import { readFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { brandSchema } from "@/contracts/reports";
import { callerOf } from "./http/rate-limit";
import { cached } from "./lib/cached";
import { Queue } from "./lib/queue";
import { checkBrand } from "./reports/check-brand";
import { readEnv } from "./config/env";

beforeAll(() => {
  vi.stubEnv("DATABASE_URL", "postgres://unused");
});

describe("cached", () => {
  it("shares one read, expires, and forgets failures", async () => {
    let t = 0,
      reads = 0;
    const get = cached(
      async (n: number) => {
        reads++;
        if (n < 0) throw new Error("no");
        return n;
      },
      { ttlMs: 10, now: () => t },
    );
    await Promise.all([get(1), get(1)]);
    expect(reads).toBe(1);
    t = 10;
    await get(1);
    expect(reads).toBe(2);
    await expect(get(-1)).rejects.toThrow();
    await expect(get(-1)).rejects.toThrow();
    expect(reads).toBe(4);
  });
});

describe("queue", () => {
  it("runs one job at a time and refuses when full", async () => {
    const queue = new Queue(2),
      order: string[] = [];
    const job = (name: string) =>
      queue.run(async () => {
        order.push(`${name} start`);
        await Promise.resolve();
        order.push(`${name} end`);
      });
    const both = Promise.all([job("a"), job("b")]);
    expect(() => job("c")).toThrow(/Try again/);
    await both;
    expect(order).toEqual(["a start", "a end", "b start", "b end"]);
    await job("d");
  });
});

describe("queue time limit", () => {
  it("gives up on a job that never ends, so the next one can run", async () => {
    const queue = new Queue(2, 5);
    const stuck = queue.run(() => new Promise(() => {}));
    const next = queue.run(async () => "done");
    await expect(stuck).rejects.toThrow(/too long/);
    await expect(next).resolves.toBe("done");
  });
});

describe("callerOf", () => {
  const from = (address: string) => callerOf(new Request("http://x", { headers: { "x-forwarded-for": address } }));
  it("trusts only the address our proxy added", () => expect(from("1.1.1.1, 2.2.2.2")).toBe("2.2.2.2"));
  it("counts one IPv6 block as one caller", () => {
    expect(from("2001:db8:1:2:aaaa::1")).toBe(from("2001:db8:1:2:bbbb::9"));
    expect(from("2001:db8::1")).toBe(from("2001:db8:0:0:5::"));
  });
});

const brand = (change: object) => brandSchema.parse(change);
/** A PNG with the given stated size and the given packed pixels. `later` adds a second header with another size. */
function png(width: number, height: number, pixels: Buffer, later?: number) {
  const chunk = (type: string, data: Buffer) => {
    const n = Buffer.alloc(4);
    n.writeUInt32BE(data.length);
    return Buffer.concat([n, Buffer.from(type), data, Buffer.alloc(4)]);
  };
  const header = (w: number, h: number) => {
    const head = Buffer.alloc(13);
    head.writeUInt32BE(w, 0);
    head.writeUInt32BE(h, 4);
    head.set([8, 6], 8);
    return chunk("IHDR", head);
  };
  return `data:image/png;base64,${Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), header(width, height), ...(later ? [header(later, later)] : []), chunk("IDAT", deflateSync(pixels)), chunk("IEND", Buffer.alloc(0))]).toString("base64")}`;
}

describe("checkBrand", () => {
  it("accepts a normal logo", () => expect(checkBrand(brand({ logo: png(2, 2, Buffer.alloc(18)) })).logo).toBeTruthy());
  it("refuses a small file that claims to be a huge picture", () =>
    expect(() => checkBrand(brand({ logo: png(30_000, 30_000, Buffer.alloc(18)) }))).toThrow(/too big/));
  it("refuses a file that unpacks to more than it claims", () =>
    expect(() => checkBrand(brand({ logo: png(2, 2, Buffer.alloc(1_000_000)) }))).toThrow(/could not open/));
  it("refuses a second header that hides the real size", () =>
    expect(() => checkBrand(brand({ logo: png(2, 2, Buffer.alloc(18), 30_000) }))).toThrow(/could not open/));
  it("trims names, keeps Arabic, refuses what the fonts cannot draw", () => {
    expect(checkBrand(brand({ company: " شركة الأرض " })).company).toBe("شركة الأرض");
    expect(() => checkBrand(brand({ company: "土地" }))).toThrow(/Latin or Arabic/);
  });
});

it("starts with the example settings, where optional ones are left empty", () => {
  const example = readFileSync(".env.example", "utf8").matchAll(/^([A-Z_]+)=(.*)$/gm);
  const settings = readEnv(Object.fromEntries([...example].map(([, name, value]) => [name, value])));
  expect(settings).toMatchObject({ DATABASE_URL: expect.stringContaining("postgres://"), TRUSTED_PROXIES: 1 });
  expect(settings.GOOGLE_CLOUD_PROJECT).toBeUndefined();
});
