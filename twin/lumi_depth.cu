// 5x5 symmetric depth filter. Work in metres, never infer a missing center.
// The host build is a test oracle for the same per-pixel code.
#ifdef __CUDACC__
#include <cuda_runtime.h>
#define PIXEL __device__
#else
#include <cmath>
#define PIXEL
#endif

constexpr int W = 1280, H = 800;
PIXEL float smooth(const float *z, int i) {
    const float c = z[i];
    if (!(c > .08f && c < 2.f) || i < 2*W || i >= W*(H-2) ||
        i%W < 2 || i%W >= W-2) return c;
    float sum = c, weight = 1.f;
    for (int j = 1; j <= 12; ++j) {
        int offset = (j+2)/5 * W + (j+2)%5 - 2;
        float a = z[i-offset], b = z[i+offset];
        if (a > .08f && a < 2.f && b > .08f && b < 2.f &&
            fabsf(a-c) < .010f && fabsf(b-c) < .010f && fabsf(a+b-2*c) < .012f) {
            sum += a+b;
            weight += 2.f;
        }
    }
    return sum / weight;
}

#ifdef __CUDACC__
__global__ void refine(const float *src, float *dst) {
    int i = blockIdx.x * blockDim.x + threadIdx.x;
    if (i < W*H) dst[i] = smooth(src, i);
}

extern "C" int filter_depth(const float *src, float *dst) {
    // A single serialized stream for both cameras, reused for the process lifetime.
    static float *buffer = nullptr;
    constexpr size_t bytes = W*H*sizeof(float);
    if (!buffer) {
        auto err = cudaMalloc(&buffer, 2*bytes);
        if (err != cudaSuccess) return err;
    }
    auto err = cudaMemcpy(buffer, src, bytes, cudaMemcpyHostToDevice);
    if (err != cudaSuccess) return err;
    refine<<<(W*H+255)/256, 256>>>(buffer, buffer+W*H);
    err = cudaGetLastError();
    if (err != cudaSuccess) return err;
    return cudaMemcpy(dst, buffer+W*H, bytes, cudaMemcpyDeviceToHost);
}
#else
extern "C" int filter_depth(const float *src, float *dst) {
    for (int i=0; i<W*H; ++i) dst[i] = smooth(src, i);
    return 0;
}
#endif
