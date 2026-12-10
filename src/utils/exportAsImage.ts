/**
 * Utility to export a DOM element as a downloadable image (PNG / JPEG)
 */
export async function downloadElementAsImage(
  elementId: string,
  filename: string = "YEP_Document",
  format: "png" | "jpeg" = "png"
): Promise<boolean> {
  const element = document.getElementById(elementId);
  if (!element) {
    console.error(`Element with id '${elementId}' not found.`);
    return false;
  }

  try {
    const width = element.offsetWidth || 1100;
    const height = element.offsetHeight || 1500;

    const scale = 2; // 2x retina scale for crisp text and graphics
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;

    const ctx = canvas.getContext("2d");
    if (!ctx) return false;

    // Fill canvas background with solid white
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);

    // Clone element to sanitize styles
    const clone = element.cloneNode(true) as HTMLElement;
    clone.style.margin = "0";
    clone.style.boxShadow = "none";

    // Collect all loaded stylesheet rules
    let cssText = `
      * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
      body { background: white; color: #0f172a; }
    `;
    
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        const rules = Array.from(sheet.cssRules || []);
        for (const rule of rules) {
          cssText += rule.cssText + "\n";
        }
      } catch (e) {
        // Skip cross-origin stylesheet errors
      }
    }

    const wrapper = document.createElement("div");
    wrapper.style.width = `${width}px`;
    wrapper.style.height = `${height}px`;
    wrapper.appendChild(clone);

    const svgString = `
      <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
        <foreignObject width="100%" height="100%">
          <div xmlns="http://www.w3.org/1999/xhtml">
            <style>
              ${cssText}
            </style>
            ${wrapper.innerHTML}
          </div>
        </foreignObject>
      </svg>
    `;

    return new Promise<boolean>((resolve) => {
      const img = new Image();
      const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(svgBlob);

      img.onload = () => {
        ctx.drawImage(img, 0, 0);
        URL.revokeObjectURL(url);

        const mimeType = format === "jpeg" ? "image/jpeg" : "image/png";
        const ext = format === "jpeg" ? "jpg" : "png";
        const dataUrl = canvas.toDataURL(mimeType, 0.95);

        const link = document.createElement("a");
        link.download = filename.endsWith(`.${ext}`) ? filename : `${filename}.${ext}`;
        link.href = dataUrl;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        resolve(true);
      };

      img.onerror = () => {
        URL.revokeObjectURL(url);
        console.error("Failed to render SVG snapshot. Triggering window.print fallback.");
        window.print();
        resolve(false);
      };

      img.src = url;
    });
  } catch (err) {
    console.error("Error exporting image:", err);
    return false;
  }
}
