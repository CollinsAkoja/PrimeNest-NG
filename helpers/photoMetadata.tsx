/**
 * Reads the hidden information at the start of the ORIGINAL photo file and reports markers that point to
 * an AI image tool or an editing app. It runs in the browser before the photo is shrunk, because shrinking
 * removes that information. The result is a signal for reviewers only: it is supplied by the lister's
 * browser, it never rejects a photo, and a clean result proves nothing because the information can be removed.
 */
export type MetadataScan = { flags: string[]; software: string | null };

const HEAD_BYTES = 768 * 1024;

// IPTC digital source types written by AI tools and by phone "generative edit" features.
const AI_MARKER = /trainedalgorithmicmedia|compositesynthetic/i;

const AI_TOOLS: [RegExp, string][] = [
  [/midjourney/i, "Midjourney"],
  [/dall[-_ ]?e/i, "DALL-E"],
  [/stable[ _-]?diffusion|\bsdxl\b/i, "Stable Diffusion"],
  [/firefly/i, "Adobe Firefly"],
  [/openai|chatgpt|gpt-image/i, "OpenAI"],
  [/comfyui|automatic1111/i, "ComfyUI or Automatic1111"],
  [/leonardo\.ai/i, "Leonardo.ai"],
  [/ideogram/i, "Ideogram"],
  [/Steps: \d+, Sampler: |"class_type"\s*:\s*"/, "AI image generator settings"],
];

const EDITORS: [RegExp, string][] = [
  [/photoshop/i, "Adobe Photoshop"],
  [/lightroom/i, "Adobe Lightroom"],
  [/\bgimp\b/i, "GIMP"],
  [/\bcanva\b/i, "Canva"],
  [/snapseed/i, "Snapseed"],
  [/picsart/i, "PicsArt"],
  [/facetune/i, "Facetune"],
  [/pixlr/i, "Pixlr"],
  [/affinity photo/i, "Affinity Photo"],
  [/\bremini\b/i, "Remini"],
  [/\bmeitu\b/i, "Meitu"],
  [/photoroom/i, "PhotoRoom"],
  [/\bfotor\b/i, "Fotor"],
];

// Sizes that popular AI generators output. Only a weak signal, and only used when the file has no camera data.
const GENERATOR_SIZES = new Set([
  "512x512", "768x768", "1024x1024", "1536x1536", "2048x2048",
  "1024x1792", "1792x1024", "1536x1024", "1024x1536",
  "1344x768", "768x1344", "1216x832", "832x1216", "1152x896", "896x1152",
]);

const NONE: MetadataScan = { flags: [], software: null };

export async function scanPhotoMetadata(
  file: File,
  info: { hasCamera: boolean; software?: string | null; width: number; height: number },
): Promise<MetadataScan> {
  try {
    const head = await file.slice(0, HEAD_BYTES).arrayBuffer();
    const text = `${info.software ?? ""}\n${new TextDecoder("latin1").decode(head)}`;

    const aiTool = AI_TOOLS.find(([re]) => re.test(text))?.[1] ?? null;
    const editor = EDITORS.find(([re]) => re.test(text))?.[1] ?? null;

    const flags: string[] = [];
    if (AI_MARKER.test(text)) flags.push("ai_marker");
    if (aiTool) flags.push("ai_software");
    if (text.includes("jumb") && text.includes("c2pa")) flags.push("c2pa");
    if (editor) flags.push("editing_software");
    if (!info.hasCamera && GENERATOR_SIZES.has(`${info.width}x${info.height}`)) flags.push("generator_size");

    const software = (aiTool ?? editor)?.slice(0, 80) ?? null;
    return { flags, software };
  } catch {
    // Never block an upload because the check could not run.
    return NONE;
  }
}
