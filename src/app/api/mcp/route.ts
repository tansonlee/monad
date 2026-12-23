import { createHash, timingSafeEqual } from "node:crypto";
import { createMcpHandler } from "mcp-handler";
import { registerTodoTools } from "./todos";

const mcp = createMcpHandler(
  (server) => {
    registerTodoTools(server);
  },
  { serverInfo: { name: "monad", version: "0.1.0" } },
);

// Hashing gives timingSafeEqual the equal-length inputs it requires.
const hash = (value: string) => createHash("sha256").update(value).digest();

async function handler(request: Request) {
  const authorization = request.headers.get("authorization") ?? "";
  const key = process.env.MCP_API_KEY;
  if (!key || !timingSafeEqual(hash(authorization), hash(`Bearer ${key}`))) {
    return new Response("Unauthorized", { status: 401, headers: { "WWW-Authenticate": "Bearer" } });
  }
  return mcp(request);
}

export { handler as GET, handler as POST };
