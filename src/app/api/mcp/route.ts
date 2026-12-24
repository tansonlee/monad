import { createMcpHandler } from "mcp-handler";
import { hasBearer } from "@/lib/bearer";
import { registerTodoTools } from "./todos";

const mcp = createMcpHandler(
  (server) => {
    registerTodoTools(server);
  },
  { serverInfo: { name: "monad", version: "0.1.0" } },
);

async function handler(request: Request) {
  if (!hasBearer(request, process.env.MCP_API_KEY)) {
    return new Response("Unauthorized", { status: 401, headers: { "WWW-Authenticate": "Bearer" } });
  }
  return mcp(request);
}

export { handler as GET, handler as POST };
