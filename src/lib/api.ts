import "server-only";
import { z } from "zod";
import { isSignedIn } from "./auth";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Wraps a route handler: requires login, turns thrown errors into JSON responses. */
export function handler<A extends unknown[]>(fn: (...args: A) => Promise<Response>, opts = { auth: true }) {
  return async (...args: A): Promise<Response> => {
    try {
      if (opts.auth && !(await isSignedIn())) throw new HttpError(401, "Please sign in again.");
      return await fn(...args);
    } catch (e) {
      if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
      if (e instanceof z.ZodError) {
        return Response.json({ error: e.issues[0]?.message ?? "Invalid input." }, { status: 400 });
      }
      console.error(e);
      return Response.json({ error: "Something went wrong on the server." }, { status: 500 });
    }
  };
}

export async function body<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new HttpError(400, "Invalid JSON.");
  }
  return schema.parse(json);
}

export const Id = z.uuid({ message: "Unknown item." });
export const Day = z.number().int().min(0).max(6);
export const DateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Dates look like 2026-12-01.");
