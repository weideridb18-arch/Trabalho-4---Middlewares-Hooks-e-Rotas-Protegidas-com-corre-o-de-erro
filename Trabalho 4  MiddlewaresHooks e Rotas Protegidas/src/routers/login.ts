import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { eq } from "drizzle-orm";
import argon2 from "argon2";
import jwt from "jsonwebtoken";
import { db } from "../database/client.ts";
import { users } from "../database/schema.ts";
import { env } from "../utils/env.ts";

export const loginRouter: FastifyPluginAsyncZod = async (server) => {
  server.post(
    "/sessions",
    {
      schema: {
        tags: ["Auth"],
        summary: "Authenticate user",
        body: z.object({
          email: z.email(),
          password: z.string(),
        }),
        response: {
          200: z.object({ token: z.string() }),
          400: z.object({ message: z.string() }),
        },
      },
    },
    async (request, reply) => {
      const { email, password } = request.body;

      const result = await db
        .select()
        .from(users)
        .where(eq(users.email, email));

      if (result.length === 0) {
        return reply.status(400).send({ message: "Invalid credentials" });
      }

      const user = result[0];
      const doesPasswordMatch = await argon2.verify(user.password, password);

      if (!doesPasswordMatch) {
        return reply.status(400).send({ message: "Invalid credentials" });
      }

      const token = jwt.sign(
        { sub: user.id, role: user.role },
        env.JWT_TOKEN
      );

      if (request.headers["x-platform"] === "web") {
        reply.setCookie("token", token, {
          httpOnly: true,
          path: "/",
        });
      }

      return reply.status(200).send({ token });
    }
  );
};
