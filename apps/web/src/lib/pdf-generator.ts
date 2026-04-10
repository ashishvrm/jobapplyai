import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

interface ParsedResume {
  full_name: string;
  email: string;
  phone: string;
  location: string;
  summary: string;
  skills: string[];
  experience: {
    company: string;
    title: string;
    start_date: string;
    end_date: string | null;
    is_current: boolean;
    description: string;
    skills_used: string[];
  }[];
  education: {
    institution: string;
    degree: string;
    field: string;
    graduation_year: number | null;
    gpa: number | null;
  }[];
  certifications: string[];
  links: Record<string, string | undefined>;
}

const MARGIN = 50;
const PAGE_WIDTH = 612; // Letter size
const PAGE_HEIGHT = 792;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const LINE_HEIGHT = 14;
const SECTION_GAP = 16;

/**
 * Generates an ATS-safe PDF from a ParsedResume JSON.
 * No images, no tables, no columns — plain text layout only.
 */
export async function generateResumePDF(
  resume: ParsedResume
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  let page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let y = PAGE_HEIGHT - MARGIN;

  function ensureSpace(needed: number) {
    if (y - needed < MARGIN) {
      page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      y = PAGE_HEIGHT - MARGIN;
    }
  }

  function drawText(
    text: string,
    options: {
      font?: typeof fontRegular;
      size?: number;
      color?: ReturnType<typeof rgb>;
      x?: number;
      maxWidth?: number;
    } = {}
  ) {
    const font = options.font ?? fontRegular;
    const size = options.size ?? 10;
    const color = options.color ?? rgb(0.1, 0.1, 0.1);
    const x = options.x ?? MARGIN;
    const maxWidth = options.maxWidth ?? CONTENT_WIDTH;

    // Word wrap
    const words = text.split(" ");
    let line = "";
    const lines: string[] = [];

    for (const word of words) {
      const testLine = line ? `${line} ${word}` : word;
      const width = font.widthOfTextAtSize(testLine, size);
      if (width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = testLine;
      }
    }
    if (line) lines.push(line);

    for (const l of lines) {
      ensureSpace(LINE_HEIGHT);
      page.drawText(l, { x, y, size, font, color });
      y -= LINE_HEIGHT;
    }
  }

  function drawSectionHeader(title: string) {
    y -= SECTION_GAP;
    ensureSpace(LINE_HEIGHT + 6);
    drawText(title.toUpperCase(), {
      font: fontBold,
      size: 11,
      color: rgb(0.15, 0.15, 0.15),
    });
    // Thin line under header
    page.drawLine({
      start: { x: MARGIN, y: y + 4 },
      end: { x: PAGE_WIDTH - MARGIN, y: y + 4 },
      thickness: 0.5,
      color: rgb(0.7, 0.7, 0.7),
    });
    y -= 4;
  }

  // --- Name ---
  drawText(resume.full_name, { font: fontBold, size: 18 });
  y -= 4;

  // --- Contact line ---
  const contactParts = [
    resume.email,
    resume.phone,
    resume.location,
    resume.links?.linkedin,
    resume.links?.github,
  ].filter(Boolean);
  if (contactParts.length > 0) {
    drawText(contactParts.join("  |  "), {
      size: 9,
      color: rgb(0.4, 0.4, 0.4),
    });
  }

  // --- Summary ---
  if (resume.summary) {
    drawSectionHeader("Summary");
    drawText(resume.summary, { size: 10 });
  }

  // --- Skills ---
  if (resume.skills?.length > 0) {
    drawSectionHeader("Skills");
    drawText(resume.skills.join(", "), { size: 10 });
  }

  // --- Experience ---
  if (resume.experience?.length > 0) {
    drawSectionHeader("Experience");
    for (const exp of resume.experience) {
      ensureSpace(LINE_HEIGHT * 3);
      drawText(`${exp.title} — ${exp.company}`, {
        font: fontBold,
        size: 10,
      });
      const dateRange = `${exp.start_date} – ${exp.end_date ?? "Present"}`;
      drawText(dateRange, { size: 9, color: rgb(0.4, 0.4, 0.4) });

      if (exp.description) {
        // Split description into bullet points if it contains newlines or bullet markers
        const bullets = exp.description
          .split(/\n|•|·/)
          .map((b) => b.trim())
          .filter(Boolean);
        for (const bullet of bullets) {
          drawText(`• ${bullet}`, { size: 10, x: MARGIN + 10, maxWidth: CONTENT_WIDTH - 10 });
        }
      }

      y -= 6; // space between entries
    }
  }

  // --- Education ---
  if (resume.education?.length > 0) {
    drawSectionHeader("Education");
    for (const edu of resume.education) {
      ensureSpace(LINE_HEIGHT * 2);
      const degreeField = [edu.degree, edu.field].filter(Boolean).join(" in ");
      drawText(`${degreeField} — ${edu.institution}`, {
        font: fontBold,
        size: 10,
      });
      if (edu.graduation_year) {
        drawText(`Graduated ${edu.graduation_year}`, {
          size: 9,
          color: rgb(0.4, 0.4, 0.4),
        });
      }
      y -= 4;
    }
  }

  // --- Certifications ---
  if (resume.certifications?.length > 0) {
    drawSectionHeader("Certifications");
    for (const cert of resume.certifications) {
      drawText(`• ${cert}`, { size: 10 });
    }
  }

  return doc.save();
}
