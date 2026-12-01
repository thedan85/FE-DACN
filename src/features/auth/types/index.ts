import type { z } from "zod";

import type {
	loginDataSchema,
	meDataSchema,
} from "../schema/auth.schema";

/** Auth DTO types (single source: `../schema/auth.schema.ts`). */

export type LoginData = z.infer<typeof loginDataSchema>;
export type MeData = z.infer<typeof meDataSchema>;
