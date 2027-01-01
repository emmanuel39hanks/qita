import { brandSchema, type Brand } from "@/contracts/reports";
import { useStored } from "@/shared/hooks/use-stored";

const DEFAULT = brandSchema.parse({});
const read = (saved: unknown): Brand => brandSchema.safeParse(saved).data ?? DEFAULT;

/** The name, colour and logo on reports. Kept in this browser only. */
export const useBrand = () => useStored("qita.brand", read);
