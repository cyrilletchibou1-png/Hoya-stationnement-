const api = process.env.API_URL || "http://127.0.0.1:8000";

export default {
  // Django exige la barre oblique finale
  trailingSlash: true,
  async rewrites() {
    return [{ source: "/api/client/:path*/", destination: `${api}/api/client/:path*/` }];
  },
};
