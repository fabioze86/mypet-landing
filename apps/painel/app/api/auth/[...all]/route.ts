import { login } from "@/lib/login";

export const GET = (request: Request) => login().handler(request);
export const POST = (request: Request) => login().handler(request);
