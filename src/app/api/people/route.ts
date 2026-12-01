import { z } from "zod";
import { body, Day, handler } from "@/lib/api";
import { lightestDay } from "@/lib/dates";
import { getStore } from "@/lib/store";

const NewPerson = z.object({
  name: z.string().trim().min(1, "Add a name.").max(120),
  relationship: z.string().trim().max(120).default(""),
  days: z.array(Day).max(7).default([]),
  request: z.string().trim().max(2000).optional(),
});

export const POST = handler(async (req: Request) => {
  const input = await body(req, NewPerson);
  const store = getStore();
  let days = [...new Set(input.days)].sort();
  if (!days.length) {
    // No days chosen: put them on the least busy day of the week.
    const { people } = await store.getState();
    days = [lightestDay(people.map((p) => p.days))];
  }
  const person = await store.createPerson({ name: input.name, relationship: input.relationship, days });
  if (input.request) person.requests.push(await store.createRequest(person.id, input.request));
  return Response.json(person, { status: 201 });
});
