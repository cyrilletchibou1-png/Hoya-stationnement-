const api = process.env.API_URL || "http://127.0.0.1:8000";
// API privée des agents (seconde instance Django)
const apiAgent = process.env.API_AGENT_URL || "http://127.0.0.1:8001";

export default {
  // Django exige la barre oblique finale
  trailingSlash: true,
  async rewrites() {
    return [
      { source: "/api/client/:path*/", destination: `${api}/api/client/:path*/` },
      { source: "/api/agent/:path*/", destination: `${apiAgent}/api/agent/:path*/` },
    ];
  },
};
