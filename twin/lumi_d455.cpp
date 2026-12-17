// Local RGB-D reader. Only the camera with the supplied serial can be started.
// stdout protocol: JSON profile, SDK rays at stride pixels, then monotonic
// receive time (double), BGR8 and aligned Z16, in host byte order.
#include <librealsense2/rs.hpp>
#include <librealsense2/rsutil.h>
#include <chrono>
#include <csignal>
#include <cmath>
#include <iomanip>
#include <iostream>
#include <stdexcept>
#include <string>

constexpr int W = 1280, H = 720;
volatile std::sig_atomic_t stopping = 0;
void request_stop(int) { stopping = 1; }

void write_image(const rs2::video_frame &frame, int bytes) {
    if (frame.get_width() != W || frame.get_height() != H || frame.get_bytes_per_pixel() != bytes)
        throw std::runtime_error("Unexpected RGB-D shape");
    auto ptr = static_cast<const char *>(frame.get_data());
    for (int y = 0; y < H; ++y)
        std::cout.write(ptr + y * frame.get_stride_in_bytes(), W * bytes);
}

int main(int argc, char **argv) try {
    const bool close_range = argc == 2 && std::string(argv[1]) == "--near";
    if (argc != 1 && !close_range) return 1;
    const int dw = close_range ? 848 : W, dh = close_range ? 480 : H;
    std::signal(SIGTERM, request_stop);
    std::signal(SIGINT, request_stop);
    std::signal(SIGPIPE, SIG_IGN);
    std::ios::sync_with_stdio(false);
    std::string serial;
    int step = 0;
    if (!(std::cin >> serial >> step) || step < 1 || step > 16) return 1;
    rs2::context ctx;
    bool found = false;
    for (auto dev : ctx.query_devices()) {
        if (serial == dev.get_info(RS2_CAMERA_INFO_SERIAL_NUMBER) &&
            std::string(dev.get_info(RS2_CAMERA_INFO_NAME)).find("D455") != std::string::npos)
            found = true;
    }
    if (!found) throw std::runtime_error("Calibrated D455 not found");
    rs2::pipeline pipe(ctx);
    rs2::config cfg;
    cfg.enable_device(serial);
    cfg.enable_stream(RS2_STREAM_COLOR, W, H, RS2_FORMAT_BGR8, 30);
    cfg.enable_stream(RS2_STREAM_DEPTH, dw, dh, RS2_FORMAT_Z16, 30);
    auto profile = pipe.start(cfg);
    auto depth_profile = profile.get_stream(RS2_STREAM_DEPTH).as<rs2::video_stream_profile>();
    if (depth_profile.width() != dw || depth_profile.height() != dh)
        throw std::runtime_error("Unexpected D455 depth profile");
    auto scale = profile.get_device().first<rs2::depth_sensor>().get_depth_scale();
    auto lens = profile.get_stream(RS2_STREAM_COLOR).as<rs2::video_stream_profile>().get_intrinsics();
    if (lens.model != RS2_DISTORTION_INVERSE_BROWN_CONRADY || lens.width != W || lens.height != H)
        throw std::runtime_error("D455 RGB intrinsics changed");
    std::cout << std::setprecision(12) << R"({"width":)" << W << R"(,"height":)" << H
              << R"(,"depth_scale_m":)" << scale << R"(,"model":"Inverse Brown Conrady","K":[[)"
              << lens.fx << ",0," << lens.ppx << "],[0," << lens.fy << "," << lens.ppy
              << R"(],[0,0,1]],"coeffs":[)";
    for (int i = 0; i < 5; ++i) std::cout << (i ? "," : "") << lens.coeffs[i];
    std::cout << "]}\n";
    for (int y = 0; y < H; y += step) for (int x = 0; x < W; x += step) {
        float pixel[2] = {float(x), float(y)}, ray[3];
        rs2_deproject_pixel_to_point(ray, &lens, pixel, 1.0f);
        std::cout.write(reinterpret_cast<const char *>(ray), sizeof(ray));
    }
    std::cout.flush();
    rs2::align align(RS2_STREAM_COLOR);
    for (int i = 0; i < 15 && !stopping; ++i) pipe.wait_for_frames(5000);
    unsigned long long last_color = 0, last_depth = 0;
    while (std::cout && !stopping) {
        auto frames = pipe.wait_for_frames(2000);
        double received = std::chrono::duration<double>(
            std::chrono::steady_clock::now().time_since_epoch()).count();
        auto rgb = frames.get_color_frame();
        auto depth = frames.get_depth_frame();
        if (!rgb || !depth || rgb.get_frame_number() <= last_color || depth.get_frame_number() <= last_depth ||
            rgb.get_frame_timestamp_domain() != depth.get_frame_timestamp_domain() ||
            std::abs(rgb.get_timestamp() - depth.get_timestamp()) > 40) continue;
        last_color = rgb.get_frame_number();
        last_depth = depth.get_frame_number();
        auto registered = align.process(frames);
        auto z = registered.get_depth_frame();
        if (!z) continue;
        std::cout.write(reinterpret_cast<const char *>(&received), sizeof(received));
        write_image(rgb, 3);
        write_image(z, 2);
        std::cout.flush();
    }
    pipe.stop();
    return 0;
} catch (const std::exception &err) {
    std::cerr << "D455: " << err.what() << std::endl;
    return 1;
}
