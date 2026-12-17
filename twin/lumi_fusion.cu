// Visual mesh from the native pair or a distance field from sampled views.
// Device memory is private to one serialized mirror. Distances are millimetres.
#include <cuda_runtime.h>
#include <cmath>
#include <cstdint>

namespace {
#ifdef LUMI_NATIVE
constexpr int W=1280, H=800, CAMS=3, STRIDE=1, TW=896, TH=1068;
#else
constexpr int W=427, H=267, CAMS=3, STRIDE=3, TW=448, TH=534;
#endif
constexpr int P=W*H, V=CAMS*P;
#ifdef LUMI_NATIVE
constexpr int MAX_VERT=V, MAX_TRI=2*V;
#else
constexpr int X=336, Y=400, Z=320, XY=X*Y, N=X*Y*Z, TILE=8;
constexpr int BX=X/TILE, BY=Y/TILE, BZ=Z/TILE, NB=BX*BY*BZ;
constexpr int MAX_VERT=160000, MAX_TRI=320000;
constexpr float STEP=2.f, BAND=9.f;
#endif
struct Camera {
    float3 origin, right, down, axis;
    float fx,fy,cx,cy;
    float d[8],height;
};
static_assert(sizeof(Camera)==25*sizeof(float));
struct Input { short x,y,z; unsigned char r,g,b,pad; };
static_assert(sizeof(Input)==10);
struct Field { float sdf; uchar4 rgb; };
struct Vertex { float3 p; uchar4 rgb; };
__constant__ Camera cam[3];

__device__ float3 sub(float3 a,float3 b) {return make_float3(a.x-b.x,a.y-b.y,a.z-b.z);}
__device__ float dot(float3 a,float3 b) {return a.x*b.x+a.y*b.y+a.z*b.z;}
#ifndef LUMI_NATIVE
__device__ float3 point(int x,int y,int z,float base) {
    return make_float3(180+STEP*x,-400+STEP*y,base+STEP*z);
}
#endif
__device__ float3 project(const Camera &c,float3 pt) {
    const float3 a=sub(pt,c.origin);
    const float z=dot(a,c.axis);
    if (z<80) return make_float3(-100,-100,0);
    const float x=dot(a,c.right)/z, y=dot(a,c.down)/z;
    const float r=x*x+y*y;
    if (r>2.f) return make_float3(-100,-100,0);
    const float *d=c.d;
    const float k=(1+r*(d[0]+r*(d[1]+r*d[4])))/(1+r*(d[5]+r*(d[6]+r*d[7])));
    const float u=x*k+2*d[2]*x*y+d[3]*(r+2*x*x);
    const float v=y*k+2*d[3]*x*y+d[2]*(r+2*y*y);
    return make_float3((u*c.fx+c.cx)/STRIDE,(v*c.fy+c.cy)/STRIDE,z);
}
#ifndef LUMI_NATIVE
__device__ int tile(int x,int y,int z) {return x+BX*(y+BY*z);}
__device__ int voxel(int x,int y,int z) {return x+X*y+XY*z;}
__device__ int3 coord(int tid) {
    const int t=threadIdx.x;
    return make_int3((tid%BX)*8+(t&7),((tid/BX)%BY)*8+((t>>3)&7),(tid/(BX*BY))*8+(t>>6));
}

#endif
// Mark only near-surface tiles. A missing measurement has zero color weight.
__global__ void prepare(const Input *in,Field *raw,int *active,float base) {
    int i=blockIdx.x*blockDim.x+threadIdx.x;
    if (i>=V) return;
    Input s=in[i];
    Field p{};
    if (s.x>0) {
        const float3 a=make_float3(s.x*.1f,s.y*.1f,s.z*.1f);
        p.sdf=dot(sub(a,cam[i/P].origin),cam[i/P].axis);
        p.rgb=make_uchar4(s.r,s.g,s.b,s.pad?130:255);
#ifndef LUMI_NATIVE
        if (a.z>base+2) {
            int x=int((a.x-180)/16),y=int((a.y+400)/16),z=int((a.z-base)/16);
            for (int k=max(0,z-1);k<=min(BZ-1,z+1);++k)
              for (int j=max(0,y-1);j<=min(BY-1,y+1);++j)
                for (int h=max(0,x-1);h<=min(BX-1,x+1);++h)
                    atomicExch(active+tile(h,j,k),1);
        }
#endif
    }
    raw[i]=p;
}

#ifndef LUMI_NATIVE
__global__ void compact(const int *active,int *list,int *count) {
    int i=blockIdx.x*blockDim.x+threadIdx.x;
    if (i<NB && active[i]) list[atomicAdd(count,1)]=i;
}

#endif

// Only bridge small holes bounded by consistent samples on opposite sides.
// Keep a short history on stable rays. Changes replace the estimate immediately.
__global__ void condition(const Field *raw,Field *filtered,float4 *history,bool reset) {
    int i=blockIdx.x*blockDim.x+threadIdx.x;
    if (i>=V) return;
    int x=i%W,y=(i%P)/W;
    Field s=raw[i];
    if (x<2 || x>=W-2 || y<2 || y>=int(cam[i/P].height)-2) {
        filtered[i]=s;history[i]={};return;
    }
    const int offsets[]={1,W,W-1,W+1,2,2*W,2*W-2,2*W+2};
    float z=s.sdf, sum=z*2,weight=s.rgb.w?2:0;
    int support=0;
    for (int j=0;j<8;j++) {
        Field a=raw[i-offsets[j]],b=raw[i+offsets[j]];
        if (!(a.rgb.w && b.rgb.w) || fabsf(a.sdf-b.sdf)>24) continue;
        float avg=.5f*(a.sdf+b.sdf);
        if (z && fabsf(z-avg)>5) continue;
        if (!z) {
            z=avg;
            s.rgb=make_uchar4((a.rgb.x+b.rgb.x)/2,(a.rgb.y+b.rgb.y)/2,(a.rgb.z+b.rgb.z)/2,85);
        }
        float w=j<4?1.f:.5f;
        weight+=w;sum+=avg*w;support++;
    }
    if (!support && s.rgb.w) {
        int n=0;
        for (int j=0;j<4;j++) for (int k=-1;k<=1;k+=2)
            n+=fabsf(raw[i+k*offsets[j]].sdf-z)<14;
        if (n<2) s={};
        else s.rgb.w=145;
    }
    if (!s.rgb.w) {filtered[i]={};history[i]={};return;}
    s.sdf=sum/weight;
    // A history sample never supplies a missing center. Only the contiguous
    // part of the five-frame window consistent with this depth can contribute.
    float4 h=reset?float4{}:history[i];
    const float measured=s.sdf;
    float values[]={h.x,h.y,h.z,h.w};
    int count=1;
    for (float old : values) {
        if (fabsf(old-measured)>5) break;
        s.sdf+=old;count++;
    }
    history[i]=make_float4(measured,count>1?h.x:0,count>2?h.y:0,count>3?h.z:0);
    s.sdf/=count;
    filtered[i]=s;
}

struct Acc {
    float w=0,r=0,g=0,b=0,d=0;
    __device__ void add(uchar4 c,float q,float dist) {
        r+=q*c.x;g+=q*c.y;b+=q*c.z;d+=q*dist;w+=q;
    }
    __device__ uchar4 color() const {
        return make_uchar4(r/w+.5f,g/w+.5f,b/w+.5f,255);
    }
};

#ifndef LUMI_NATIVE
// Distance to measured surfaces. The confidence shell has a finite thickness
// and must not be consumed as a collision model or measured object dimensions.
__global__ void integrate(const int *tiles,const Field *map,const Input *images,Field *field,float base) {
    int3 n=coord(tiles[blockIdx.x]);
    int i=voxel(n.x,n.y,n.z);
    float3 pt=point(n.x,n.y,n.z,base);
    float closest=BAND*BAND;
    Acc color;
    for (int k=0;k<CAMS;k++) {
        const Camera &c=cam[k];
        float3 p=project(c,pt);
        if (!(p.x>=0 && p.x<W-1 && p.y>=0 && p.y<c.height-1)) continue;
        int u=int(p.x+.5f),v=int(p.y+.5f);
        for(int y=max(0,v-2);y<=min(int(c.height)-1,v+2);y++) {
            for(int x=max(0,u-2);x<=min(W-1,u+2);x++) {
                int idx=k*P+x+W*y;
                Field f=map[idx];
                float d=f.sdf-p.z;
                if (!f.rgb.w || fabsf(d)>BAND*1.5f) continue;
                Input o=images[idx];
                if (!o.x || o.z*.1f<base+2) continue;
                float3 a=make_float3(o.x*.1f,o.y*.1f,o.z*.1f);
                // Apply the temporally filtered optical-depth displacement.
                float depth=dot(sub(a,c.origin),c.axis);
                float shift=(f.sdf-depth)/depth;
                float3 diff=sub(a,pt);
                diff.x+=shift*(a.x-c.origin.x);
                diff.y+=shift*(a.y-c.origin.y);
                diff.z+=shift*(a.z-c.origin.z);
                float dist=dot(diff,diff);
                if (dist>BAND*BAND) continue;
                closest=fminf(closest,dist);
                color.add(f.rgb,f.rgb.w/(1+dist*.16f),0);
            }
        }
    }
    if (color.w>0) field[i]={sqrtf(closest)-3.8f,color.color()};
}

// A narrow band of local, confidence-decaying interpolation. Measured
// samples stay anchored. Empty space is never carried over from a prior frame.
__global__ void regularize(const int *tiles,const Field *src,Field *dst) {
    int3 n=coord(tiles[blockIdx.x]);
    int i=voxel(n.x,n.y,n.z);
    if (!n.x || !n.y || !n.z || n.x>=X-1 || n.y>=Y-1 || n.z>=Z-1) {
        dst[i]=src[i];return;
    }
    Field center=src[i];
    Acc a;
    int support=0;
    for (int k=-1;k<=1;k++) for (int j=-1;j<=1;j++) for (int h=-1;h<=1;h++) {
        Field s=src[i+h+j*X+k*XY];
        if (!s.rgb.w) continue;
        if (center.rgb.w==255 && fabsf(s.sdf-center.sdf)>8) continue;
        float w=s.rgb.w==1?.22f:s.rgb.w/255.f;
        if (!(k||j||h)) w*=center.rgb.w==255?4.f:1.f;
        else ++support;
        a.add(s.rgb,w,s.sdf);
    }
    Field value{};
    if (a.w>0 && (center.rgb.w || support>=4)) {
        value={a.d/a.w,a.color()};
        value.rgb.w=center.rgb.w?center.rgb.w:(unsigned char)fminf(180,a.w*16);
    }
    dst[i]=value;
}

// One vertex per active surface cell at the mean of observed edge crossings.
// Neither unknown space nor the outside of the volume creates a closing face.
__global__ void vertices(const int *tiles,const Field *field,int *id,Vertex *out,int *count,float base) {
    int3 n=coord(tiles[blockIdx.x]);
    if (n.x>=X-1 || n.y>=Y-1 || n.z>=Z-1) return;
    int i=voxel(n.x,n.y,n.z);
    int pos=0,neg=0;
    Field f[8];
    for (int k=0;k<8;k++) {
        f[k]=field[i+(k&1)+X*((k>>1)&1)+XY*(k>>2)];
        if (f[k].rgb.w) {
            if (f[k].sdf>=0) ++pos; else ++neg;
        }
    }
    if (!(pos && neg)) return;
    float3 offset={};
    Acc a;
    for (int j=0;j<8;j++) {
        if (!f[j].rgb.w) continue;
        for (int bit=1;bit<=4;bit*=2) {
            if (j&bit) continue;
            int k=j|bit;
            if (!f[k].rgb.w || (f[j].sdf<0)==(f[k].sdf<0) || fabsf(f[j].sdf-f[k].sdf)>6) continue;
            float t=f[j].sdf/(f[j].sdf-f[k].sdf);
            offset.x+=(j&1)+(bit==1?t:0);
            offset.y+=((j>>1)&1)+(bit==2?t:0);
            offset.z+=(j>>2)+(bit==4?t:0);
            a.add(f[j].rgb,1-t,0);a.add(f[k].rgb,t,0);
        }
    }
    if (!a.w) return;
    int idx=atomicAdd(count,1);
    if (idx>=MAX_VERT) return;
    float3 b=point(n.x,n.y,n.z,base);
    b.x+=STEP*offset.x/a.w;b.y+=STEP*offset.y/a.w;b.z+=STEP*offset.z/a.w;
    out[idx]={b,a.color()};
    id[i]=idx+1;
}

__global__ void faces(const int *tiles,const Field *field,const int *id,int3 *out,int *count) {
    const int3 n=coord(tiles[blockIdx.x]);
    if (!n.x || !n.y || !n.z || n.x>=X-1 || n.y>=Y-1 || n.z>=Z-1) return;
    const int i=voxel(n.x,n.y,n.z);
    if (!id[i] || !field[i].rgb.w) return;
    const int axis[]={1,X,XY,1,X};
    for (int k=0;k<3;k++) {
        Field a=field[i],b=field[i+axis[k]];
        if (!b.rgb.w || (a.sdf<0)==(b.sdf<0) || fabsf(a.sdf-b.sdf)>6) continue;
        int u=axis[k+1],v=axis[k+2];
        int x=id[i]-1,y=id[i-u]-1,z=id[i-u-v]-1,w=id[i-v]-1;
        if (y<0 || z<0 || w<0) continue;
        if (a.sdf>=0) {int tmp=w;w=y;y=tmp;}
        int at=atomicAdd(count,2);
        if (at+1>=MAX_TRI) return;
        out[at]=make_int3(x,y,z);
        out[at+1]=make_int3(x,z,w);
    }
}

#endif

// Rectify only supported table colors. Objects and the robot cannot become
// permanent stains in the texture, and blank areas carry zero confidence.
__global__ void tabletop(const Input *in,uchar4 *out,float base) {
    int i=blockIdx.x*blockDim.x+threadIdx.x;
    if (i>=TW*TH) return;
    float3 pt=make_float3(180+670.f*(i%TW)/(TW-1),-400+800.f*(i/TW)/(TH-1),base);
    Acc a;
    for (int k=0;k<CAMS;k++) {
        float3 p=project(cam[k],pt);
        if (!(p.x>=0 && p.x<W-1 && p.y>=0 && p.y<cam[k].height-1)) continue;
        int u=int(p.x),v=int(p.y);
        float x=p.x-u,y=p.y-v;
        for (int j=0;j<4;j++) {
            Input s=in[k*P+u+(j&1)+W*(v+(j>>1))];
            float z=s.z*.1f-base;
            if (!s.x || z>6.f || z< -9.f) continue;
            float w=(j&1?x:1-x)*(j&2?y:1-y)*(k==0?1.f:k==1?.12f:.5f);
            a.add(make_uchar4(s.r,s.g,s.b,255),w,0);
        }
    }
    if (a.w>.08f) {
        uchar4 c=a.color();
        c.w=(unsigned char)fminf(255,255*a.w);
        out[i]=c;
    } else out[i]={};
}

#ifdef LUMI_NATIVE
#include "lumi_native.cuh"
#endif
struct Workspace {
#ifdef LUMI_NATIVE
    Native native;
#endif
    Input in[V];
    float4 history[V];
    Field raw[V],filtered[V];
    int counters[3];
#ifdef LUMI_NATIVE
    int id[V];
#else
    Field field[N],scratch[N];
    int active[NB],tiles[NB],id[N];
#endif
    Vertex v[MAX_VERT];
    int3 f[MAX_TRI];
    uchar4 texture[TW*TH];
};
Workspace *gpu=nullptr;
}

#define GPU(x) do { cudaError_t e=(x); if(e!=cudaSuccess) return int(e); } while(0)
#ifdef LUMI_NATIVE
extern "C" int nativeInit(const float3 *rays) {
    if (!gpu) GPU(cudaMalloc(&gpu,sizeof(Workspace)));
    GPU(cudaMemcpy(gpu->native.rays,rays,2*P*sizeof(float3),cudaMemcpyHostToDevice));
    return 0;
}
// RealSense has 720 rows. The last 80 rows of its slot stay invalid.
extern "C" int nativeExternal(const float3 *rays) {
    if (!gpu) return -2;
    constexpr int pixels=720*W;
    Native *s=&gpu->native;
    GPU(cudaMemcpy(s->rays+2*P,rays,pixels*sizeof(float3),cudaMemcpyHostToDevice));
    return 0;
}
extern "C" int nativeFuse(const uchar3 *rgb,const float *depth,const float *pred,
                          const float4 *bias,int *added,
#else
extern "C" int fuse(
#endif
                    const float *cameras,
#ifdef LUMI_NATIVE
                    const float4 *boxes,int links,int predicted,
#else
                    const Input *images,
#endif
                    float table,int reset,
                    Vertex *v,int3 *f,uchar4 *texture,int *counts) {
    if (!gpu) {
        GPU(cudaMalloc(&gpu,sizeof(Workspace)));
        reset=1;
    }
    GPU(cudaMemcpyToSymbol(cam,cameras,sizeof(Camera)*3));
#ifdef LUMI_NATIVE
    const int views=cameras[3*25-1]>0 ? 3 : 2;
    if (links<0 || links>16 || predicted<0 || predicted>views || (predicted && !pred)) return -2;
    GPU(cudaMemcpyToSymbol(arm,boxes,links*3*sizeof(float4)));
    Native *s=&gpu->native;
    GPU(cudaMemcpy(s->depth,depth,views*P*sizeof(float),cudaMemcpyHostToDevice));
    GPU(cudaMemcpy(s->rgb,rgb,views*P*sizeof(uchar3),cudaMemcpyHostToDevice));
    if (pred) GPU(cudaMemcpy(s->prediction,pred,predicted*P*sizeof(float),cudaMemcpyHostToDevice));
    GPU(cudaMemset(s->added,0,sizeof(s->added)));
    liftNative<<<(V+255)/256,256>>>(s,gpu->in,s->added,*bias,table,predicted);
#else
    GPU(cudaMemcpy(gpu->in,images,sizeof(gpu->in),cudaMemcpyHostToDevice));
#endif
    GPU(cudaMemset(gpu->counters,0,sizeof(gpu->counters)));
#ifdef LUMI_NATIVE
    prepare<<<(V+255)/256,256>>>(gpu->in,gpu->raw,nullptr,table);
    condition<<<(V+255)/256,256>>>(gpu->raw,gpu->filtered,gpu->history,reset);
    tabletop<<<(TW*TH+255)/256,256>>>(gpu->in,gpu->texture,table);
    nativeVertices<<<(V+255)/256,256>>>(s,gpu->filtered,gpu->v,gpu->id,gpu->counters+1,table,links);
    nativeFaces<<<(V+255)/256,256>>>(gpu->v,gpu->id,gpu->f,gpu->counters+2);
    GPU(cudaMemcpy(added,s->added,sizeof(s->added),cudaMemcpyDeviceToHost));
#else
    GPU(cudaMemset(gpu->active,0,sizeof(gpu->active)));
    GPU(cudaMemset(gpu->field,0,sizeof(gpu->field)));
    GPU(cudaMemset(gpu->scratch,0,sizeof(gpu->scratch)));
    GPU(cudaMemset(gpu->id,0,sizeof(gpu->id)));
    float base=table+2.f;
    prepare<<<(V+255)/256,256>>>(gpu->in,gpu->raw,gpu->active,base);
    compact<<<(NB+255)/256,256>>>(gpu->active,gpu->tiles,gpu->counters);
    condition<<<(V+255)/256,256>>>(gpu->raw,gpu->filtered,gpu->history,reset);
    tabletop<<<(TW*TH+255)/256,256>>>(gpu->in,gpu->texture,table);
    GPU(cudaMemcpy(counts,gpu->counters,sizeof(int),cudaMemcpyDeviceToHost));
    if (counts[0]) {
        integrate<<<counts[0],512>>>(gpu->tiles,gpu->filtered,gpu->in,gpu->field,base);
        for(int i=0;i<3;i++) {
            regularize<<<counts[0],512>>>(gpu->tiles,gpu->field,gpu->scratch);
            regularize<<<counts[0],512>>>(gpu->tiles,gpu->scratch,gpu->field);
        }
        vertices<<<counts[0],512>>>(gpu->tiles,gpu->field,gpu->id,gpu->v,gpu->counters+1,base);
        faces<<<counts[0],512>>>(gpu->tiles,gpu->field,gpu->id,gpu->f,gpu->counters+2);
    }
#endif
    GPU(cudaGetLastError());
    GPU(cudaMemcpy(counts,gpu->counters,3*sizeof(int),cudaMemcpyDeviceToHost));
    if (counts[1]>MAX_VERT || counts[2]>MAX_TRI) return -1;
    GPU(cudaMemcpy(v,gpu->v,counts[1]*sizeof(Vertex),cudaMemcpyDeviceToHost));
    GPU(cudaMemcpy(f,gpu->f,counts[2]*sizeof(int3),cudaMemcpyDeviceToHost));
    GPU(cudaMemcpy(texture,gpu->texture,sizeof(gpu->texture),cudaMemcpyDeviceToHost));
    return 0;
}

extern "C" void release() {
    if (gpu) cudaFree(gpu);
    gpu=nullptr;
}

#include <vector>
#include <algorithm>

namespace {
int root(std::vector<int> &p,int i) {
    while (p[i]!=i) {p[i]=p[p[i]];i=p[i];}
    return i;
}
}
// Remove tiny disconnected fragments. Laplacian passes with alternating
// signs reduce staircase artifacts without continually shrinking the object.
extern "C" void polish(Vertex *v,int *f,int *counts) {
    int n=counts[1],m=counts[2];
    std::vector<int> labels(n),sizes(n,1),map(n,-1);
    for (int i=0;i<n;i++) labels[i]=i;
    for (int i=0;i<m;i++) for (int j=1;j<3;j++) {
        int a=root(labels,f[i*3]),b=root(labels,f[i*3+j]);
        if (a==b) continue;
        if (sizes[a]<sizes[b]) std::swap(a,b);
        labels[b]=a;sizes[a]+=sizes[b];
    }
    int nv=0,nt=0;
    for (int i=0;i<n;i++) if (sizes[root(labels,i)]>=105) {
        map[i]=nv;v[nv++]=v[i];
    }
    for (int i=0;i<m;i++) if (map[f[i*3]]>=0) {
        for(int j=0;j<3;j++) f[3*nt+j]=map[f[3*i+j]];
        nt++;
    }
    counts[1]=nv;counts[2]=nt;
#ifdef LUMI_NATIVE
    // One index buffer, ordered head-only / common / waist-only. The
    // browser changes its draw range without re-uploading vertices.
    auto group=[&](int i) {
        return v[f[3*i]].rgb.w | v[f[3*i+1]].rgb.w | v[f[3*i+2]].rgb.w;
    };
    auto exchange=[&](int i,int j) {
        for (int k=0;k<3;k++) std::swap(f[3*i+k],f[3*j+k]);
    };
    int left=0,right=nt;
    for (int i=0;i<right;) {
        if (group(i)==2) exchange(i,--right);
        else {
            if (group(i)==1) exchange(i,left++);
            ++i;
        }
    }
    counts[3]=left;
    counts[4]=right;
    counts[5]=0;
    // The first part of the common range is the D455 display surface.
    for (int i=left;i<right;i++) if (group(i)==4) exchange(i,left+counts[5]++);
#endif
    std::vector<float4> sum(nv);
    for (float step : {.6f,.6f,-.45f,.6f,-.45f}) {
        std::fill(sum.begin(),sum.end(),float4{});
        for (int i=0;i<nt;i++) for(int j=0;j<3;j++) {
            int a=f[i*3+j],b=f[i*3+(j+1)%3];
            const float3 &u=v[a].p,&w=v[b].p;
            sum[a].x+=w.x;sum[a].y+=w.y;sum[a].z+=w.z;sum[a].w++;
            sum[b].x+=u.x;sum[b].y+=u.y;sum[b].z+=u.z;sum[b].w++;
        }
        for (int i=0;i<nv;i++) if (sum[i].w>0) {
            float3 &a=v[i].p;
            a.x+=step*(sum[i].x/sum[i].w-a.x);
            a.y+=step*(sum[i].y/sum[i].w-a.y);
            a.z+=step*(sum[i].z/sum[i].w-a.z);
        }
    }
}
