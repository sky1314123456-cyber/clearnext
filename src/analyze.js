const supportedMimeTypes = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp"
]);

export const analysisSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    summary: { type: "string" },
    documentType: { type: "string" },
    urgency: { type: "string", enum: ["low", "medium", "high"] },
    actions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          task: { type: "string" },
          deadline: { type: ["string", "null"] },
          evidence: { type: "string" }
        },
        required: ["task", "deadline", "evidence"]
      }
    },
    keyDetails: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          label: { type: "string" },
          value: { type: "string" },
          evidence: { type: "string" }
        },
        required: ["label", "value", "evidence"]
      }
    },
    questions: { type: "array", items: { type: "string" } },
    uncertainties: { type: "array", items: { type: "string" } },
    disclaimer: { type: "string" }
  },
  required: [
    "summary",
    "documentType",
    "urgency",
    "actions",
    "keyDetails",
    "questions",
    "uncertainties",
    "disclaimer"
  ]
};

export async function analyzeDocument(input, config = {}) {
  validateInput(input);

  if (!config.apiKey) {
    return demoAnalysis(input.language);
  }

  const isPdf = input.mimeType === "application/pdf";
  const fileContent = isPdf
    ? {
        type: "input_file",
        filename: input.fileName,
        file_data: input.dataUrl
      }
    : {
        type: "input_image",
        image_url: input.dataUrl,
        detail: "high"
      };

  const languageInstruction = input.language === "en"
    ? "Respond in clear, simple English."
    : "请使用清晰、简单的简体中文回答。";

  const apiResponse = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: config.model || "gpt-5-mini",
      instructions: [
        "You are ClearNext, an assistant that turns confusing documents into actionable information.",
        languageInstruction,
        "Only use facts visible in the supplied document.",
        "Quote short, exact evidence for every action and key detail.",
        "Never invent a deadline, amount, consequence, or contact detail.",
        "If something is unclear, place it in uncertainties.",
        "You organize information; you do not provide medical, legal, or financial advice."
      ].join(" "),
      input: [{
        role: "user",
        content: [
          {
            type: "input_text",
            text: "Analyze this document. Explain what it means and identify the user's next steps."
          },
          fileContent
        ]
      }],
      text: {
        format: {
          type: "json_schema",
          name: "clearnext_document_analysis",
          strict: true,
          schema: analysisSchema
        }
      }
    })
  });

  const payload = await apiResponse.json();
  if (!apiResponse.ok) {
    const error = new Error(payload.error?.message || "OpenAI could not analyze this document.");
    error.statusCode = apiResponse.status >= 500 ? 502 : 400;
    throw error;
  }

  const outputText = payload.output
    ?.flatMap((item) => item.content || [])
    .find((item) => item.type === "output_text")
    ?.text;

  if (!outputText) {
    const error = new Error("The model returned no analysis. Please try another document.");
    error.statusCode = 502;
    throw error;
  }

  try {
    return { ...JSON.parse(outputText), demo: false };
  } catch {
    const error = new Error("The model returned an unreadable analysis. Please try again.");
    error.statusCode = 502;
    throw error;
  }
}

function validateInput(input) {
  if (!input || typeof input !== "object") badRequest("No document was provided.");
  if (!input.fileName || typeof input.fileName !== "string") badRequest("The file name is missing.");
  if (!supportedMimeTypes.has(input.mimeType)) badRequest("Please upload a PDF, PNG, JPG, or WebP file.");
  if (typeof input.dataUrl !== "string" || !input.dataUrl.startsWith(`data:${input.mimeType};base64,`)) {
    badRequest("The uploaded file could not be read.");
  }
  if (!new Set(["zh", "en"]).has(input.language)) badRequest("Unsupported output language.");
}

function badRequest(message) {
  const error = new Error(message);
  error.statusCode = 400;
  throw error;
}

function demoAnalysis(language = "zh") {
  if (language === "en") {
    return {
      summary: "This is a request to provide one missing document before your application can continue.",
      documentType: "Application follow-up notice",
      urgency: "high",
      actions: [{
        task: "Email a copy of the requested proof of address to the office.",
        deadline: "July 30, 2026",
        evidence: "Please provide proof of address no later than 30 July 2026."
      }],
      keyDetails: [
        { label: "Deadline", value: "July 30, 2026", evidence: "no later than 30 July 2026" },
        { label: "Submission method", value: "Email", evidence: "send the document by email" }
      ],
      questions: ["Which types of proof of address are accepted?", "Can I request an extension?"],
      uncertainties: ["The notice does not say whether screenshots are accepted."],
      disclaimer: "Confirm important details with the organization that issued this notice.",
      demo: true
    };
  }

  return {
    summary: "这是一封补交材料通知；你的申请需要收到缺失文件后才能继续处理。",
    documentType: "申请材料补交通知",
    urgency: "high",
    actions: [{
      task: "通过电子邮件向办理机构提交地址证明副本。",
      deadline: "2026年7月30日",
      evidence: "请于2026年7月30日前提供地址证明。"
    }],
    keyDetails: [
      { label: "截止日期", value: "2026年7月30日", evidence: "于2026年7月30日前" },
      { label: "提交方式", value: "电子邮件", evidence: "通过电子邮件发送文件" }
    ],
    questions: ["可以接受哪些类型的地址证明？", "是否可以申请延长提交期限？"],
    uncertainties: ["通知没有说明是否接受文件截图。"],
    disclaimer: "请向发出通知的机构确认重要信息。",
    demo: true
  };
}
