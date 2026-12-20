import "server-only";
import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { fetchImage, processImage, uploadToMedia } from "@/lib/media/upload";
import { fail, ok, safe } from "../result";

// The request carries the base64 text (a third larger) and the platform stops bodies near 4 MB.
const MAX_BASE64_BYTES = 3 * 1024 * 1024;

export function registerImageTools(server: McpServer) {
  server.registerTool(
    "upload_image",
    {
      title: "Upload an image",
      description:
        "Stores an image on the media domain for use in a post's cover or body. Give an https address the server can fetch (preferred), or base64 for a small image. It is converted to WebP and capped at 1600 px wide. Returns the public address and its size: use them as cover_image, cover_width and cover_height, or as an img src in body_html.",
      inputSchema: {
        url: z.string().optional().describe("Public https address of a JPEG, PNG, WebP, GIF, AVIF or TIFF image"),
        base64: z.string().optional().describe("The image bytes, base64, at most 3 MB decoded. Only for small images."),
        name: z.string().min(1).max(120).describe("A short descriptive file name, e.g. trial-balance-example"),
      },
      annotations: { destructiveHint: false },
    },
    (args) =>
      safe(async () => {
        if (Boolean(args.url) === Boolean(args.base64)) return fail("Give exactly one of url or base64");
        let input: Buffer;
        if (args.url) input = await fetchImage(args.url);
        else {
          input = Buffer.from(args.base64 as string, "base64");
          if (input.length === 0) return fail("The base64 data is empty");
          if (input.length > MAX_BASE64_BYTES) return fail("The base64 image is larger than 3 MB; send a url instead");
        }
        const { data, width, height } = await processImage(input);
        const { publicUrl } = await uploadToMedia(data, args.name);
        return ok({
          public_url: publicUrl,
          width,
          height,
          note: "Served as uploaded until the smaller sizes are generated: run `pnpm optimize:media --upload` locally and deploy to add them. Not required for the image to work.",
        });
      }),
  );
}
