// Full sensor grids used exclusively for appearance. Depth and prediction are
// optical Z in mm. The corrected rays are fixed while a calibration is active.
struct Native {
    float3 rays[V];
    float depth[V],prediction[V];
    uchar3 rgb[V];
    int added[3];
};

// Predict a local residual against real samples rather than assigning absolute
// scale to the network. Use only the current frames to extend depth support.
__global__ void liftNative(const Native *s, Input *out, int *added, float4 bias,
                           float table, int predicted) {
    int i=blockDim.x*blockIdx.x+threadIdx.x;
    if (i>=V) return;
    out[i]={};
    const int k=i/P;
    const int x=i%W,y=i%P/W;
    const Camera &c=cam[k];
    if (y>=c.height) return;
    float z=s->depth[i], p=(k<predicted)?s->prediction[i]:0.f;
    bool valid=z>80 && z<2000;
    bool infer=p>80 && p<2000;
    if (!valid && !infer) return;
    float3 r=s->rays[i];
    float ref=valid?z:p;
    float3 a=make_float3(c.origin.x+r.x*ref,c.origin.y+r.y*ref,c.origin.z+r.z*ref);
    if (a.x<120 || a.x>910 || fabsf(a.y)>460 || a.z<table-60 || a.z>360) return;
    uchar3 rgb=s->rgb[i];
    if (infer) {
        // A small window anchors measured pixels. Wider gaps need support
        // from nearby rays of similar appearance and compatible range.
        float w=0, sum=0;
        int step=valid?2:4;
        for (int j=-5;j<=5;j++) for(int h=-5;h<=5;h++) {
            int u=x+h*step,v=y+j*step;
            if (u<0 || u>=W || v<0 || v>=int(c.height)) continue;
            int idx=i+(h+j*W)*step;
            float d=s->depth[idx],q=s->prediction[idx];
            if (!(d>80 && d<2000 && fabsf(q-p)<65 && fabsf(d-q)<45)) continue;
            uchar3 col=s->rgb[idx];
            float err=abs(int(col.x)-rgb.x)+abs(int(col.y)-rgb.y)+abs(int(col.z)-rgb.z);
            float weight=1.f/(1+.07f*(h*h+j*j)+err*err*.0008f+.002f*(q-p)*(q-p));
            w+=weight;
            sum+=(d-q)*weight;
        }
        if (w>.45f) {
            float corrected=p+sum/w;
            if (!valid) z=corrected;
            else if (fabsf(z-corrected)<18) z=.4f*z+.6f*corrected;
        } else if (!valid) return;
    }
    if (!k) {
        float t=fminf(1.f,fmaxf(0.f,fminf(z-bias.x,bias.y-z)/20));
        z+=t*fminf(4.f,fmaxf(0.f,z*bias.z+bias.w));
    }
    a=make_float3(c.origin.x+r.x*z,c.origin.y+r.y*z,c.origin.z+r.z*z);
    if (a.x<180 || a.x>850 || fabsf(a.y)>400 || a.z<table-12 || a.z>300) return;
    if (!valid && a.z>table+5) atomicAdd(added+k,1);
    out[i]={short(__float2int_rn(a.x*10)),short(__float2int_rn(a.y*10)),
            short(__float2int_rn(a.z*10)),rgb.x,rgb.y,rgb.z,(unsigned char)!valid};
}

__constant__ float4 arm[16][3];
__device__ bool onArm(float3 a,int n) {
    for (int i=0;i<n;i++) {
        int j=0;
        for (;j<3;j++) {
            float4 m=arm[i][j];
            if (fabsf(m.x*a.x+m.y*a.y+m.z*a.z+m.w)>1) break;
        }
        if (j==3) return true;
    }
    return false;
}

// Preserve true texture coordinates by constructing the surface in the
// sensor grid. Record which surfaces overlap in the other camera. Surfaces
// behind another observation stay available to both viewing directions.
__global__ void nativeVertices(const Native *s,const Field *map,Vertex *out,
                               int *id,int *count,float table,int links) {
    int i=blockDim.x*blockIdx.x+threadIdx.x;
    if (i>=V) return;
    id[i]=0;
    Field h=map[i];
    if (!h.rgb.w) return;
    int k=i/P,x=i%W,y=(i%P)/W;
    float3 r=s->rays[i],o=cam[k].origin;
    float z=h.sdf;
    // A narrow skirt around raised surfaces keeps their contact with the
    // table continuous, including shallow depressions in measured depth.
    if (o.z+r.z*z<table+5) {
        if (k) return;
        bool nearby=false;
        for (int j=-16;j<=16 && !nearby;j+=8) for (int l=-16;l<=16;l+=8) {
            if (x+l<0 || x+l>=W || y+j<0 || y+j>=H) continue;
            int t=i+j*W+l;
            if (map[t].rgb.w && o.z+s->rays[t].z*map[t].sdf>table+8) nearby=true;
        }
        if (!nearby) return;
    }
    float sum=0,w=0;
    for (int j=-4;j<=4;j++) for(int l=-4;l<=4;l++) {
        if (x+l<0 || x+l>=W || y+j<0 || y+j>=H) continue;
        Field f=map[i+j*W+l];
        float d=f.sdf-z;
        if (!f.rgb.w || fabsf(d)>18) continue;
        float t=1.f/(1+.06f*(j*j+l*l)+.01f*d*d);
        w+=t;sum+=t*d;
    }
    if (w<4) return;
    z+=sum/w;
    float3 a=make_float3(o.x+r.x*z,o.y+r.y*z,o.z+r.z*z);
    a.z=fmaxf(a.z,table+.8f);
    if (a.x<180 || a.x>850 || fabsf(a.y)>400 || a.z>300) return;
    if (onArm(a,links)) return;
    if (k==2) {
        // Require local support on the reverse side. Discard flying pixels
        // in front of a surface actually visible to the opposite camera.
        if (a.z<table+6 || w<9) return;
        for (int other=0;other<2;other++) {
            float3 q=project(cam[other],a);
            if (!(q.x>=0 && q.x<W-1 && q.y>=0 && q.y<H-1)) continue;
            Field obs=map[other*P+int(q.x+.5f)+W*int(q.y+.5f)];
            if (obs.rgb.w==255 && q.z<obs.sdf-30) return;
        }
        h.rgb.w=4;
    } else {
        float3 q=project(cam[1-k],a);
        h.rgb.w=0;  // shared in both draw ranges
        if (q.x>=0 && q.x<W-1 && q.y>=0 && q.y<H-1) {
            Field other=map[(1-k)*P+int(q.x+.5f)+W*int(q.y+.5f)];
            if (other.rgb.w && q.z<other.sdf+4 && (k || a.z>table+5)) {
                if (k && other.rgb.w==255 && q.z<other.sdf-40 && !s->depth[i]) return;
                h.rgb.w=k+1;
            }
        }
    }
    int n=atomicAdd(count,1);
    if (n>=MAX_VERT) return;
    id[i]=n+1;
    out[n]={a,h.rgb};
}

__device__ float edge(const Vertex *v,int a,int b) {
    if (a<0 || b<0) return 1e8f;
    float3 d=sub(v[a].p,v[b].p);
    return dot(d,d);
}
__device__ void emit(const Vertex *v, int3 *out, int *count,int a,int b,int c) {
    if (edge(v,a,b)>225 || edge(v,b,c)>225 || edge(v,c,a)>225) return;
    int n=atomicAdd(count,1);
    if (n<MAX_TRI) out[n]=make_int3(a,b,c);
}
__global__ void nativeFaces(const Vertex *v,const int *id,int3 *out,int *count) {
    int i=blockDim.x*blockIdx.x+threadIdx.x;
    if (i>=V || i%W==0 || i%P<W) return;
    int a=id[i-W-1]-1,b=id[i-1]-1,c=id[i]-1,d=id[i-W]-1;
    if (edge(v,a,c)<=edge(v,b,d)) {
        emit(v,out,count,a,b,c);
        emit(v,out,count,a,c,d);
    } else {
        emit(v,out,count,a,b,d);
        emit(v,out,count,b,c,d);
    }
}
