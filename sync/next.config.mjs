const securityHeaders = [
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // 本服务只提供 JSON API（无内联脚本/样式），可安全收紧 CSP：
  // default-src 全禁、img/data 仅自源与 data，script 全禁。
  {
    key: "Content-Security-Policy",
    value:
      "default-src 'none'; img-src 'self' data:; style-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  },
];

export default {
  serverExternalPackages: ["@electric-sql/pglite"],
  devIndicators: false,
  async headers() {
    return [
      {
        source: "/api/:path*",
        headers: securityHeaders,
      },
    ];
  },
};
