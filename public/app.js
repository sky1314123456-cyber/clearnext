const elements = {
  fileInput: document.querySelector("#fileInput"),
  dropZone: document.querySelector("#dropZone"),
  fileCard: document.querySelector("#fileCard"),
  fileName: document.querySelector("#fileName"),
  fileSize: document.querySelector("#fileSize"),
  fileType: document.querySelector("#fileType"),
  removeFile: document.querySelector("#removeFile"),
  analyzeButton: document.querySelector("#analyzeButton"),
  language: document.querySelector("#language"),
  errorMessage: document.querySelector("#errorMessage"),
  modeBadge: document.querySelector("#modeBadge"),
  emptyState: document.querySelector("#emptyState"),
  loadingState: document.querySelector("#loadingState"),
  loadingMessage: document.querySelector("#loadingMessage"),
  results: document.querySelector("#results")
};

let selectedFile = null;

fetch("/api/health")
  .then((response) => response.json())
  .then(({ mode }) => {
    elements.modeBadge.textContent = mode === "openai" ? "● OpenAI connected" : "◌ Demo mode";
  })
  .catch(() => { elements.modeBadge.textContent = "Offline"; });

elements.fileInput.addEventListener("change", () => selectFile(elements.fileInput.files[0]));
elements.removeFile.addEventListener("click", clearFile);
elements.analyzeButton.addEventListener("click", analyze);

for (const eventName of ["dragenter", "dragover"]) {
  elements.dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    elements.dropZone.classList.add("dragging");
  });
}

for (const eventName of ["dragleave", "drop"]) {
  elements.dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    elements.dropZone.classList.remove("dragging");
  });
}

elements.dropZone.addEventListener("drop", (event) => selectFile(event.dataTransfer.files[0]));

function selectFile(file) {
  hideError();
  if (!file) return;

  const allowed = ["application/pdf", "image/png", "image/jpeg", "image/webp"];
  if (!allowed.includes(file.type)) return showError("请选择 PDF、PNG、JPG 或 WebP 文件。");
  if (file.size > 15 * 1024 * 1024) return showError("文件不能超过 15 MB。");

  selectedFile = file;
  elements.fileName.textContent = file.name;
  elements.fileSize.textContent = formatBytes(file.size);
  elements.fileType.textContent = file.type === "application/pdf" ? "PDF" : file.type.split("/")[1].toUpperCase();
  elements.fileCard.hidden = false;
  elements.analyzeButton.disabled = false;
}

function clearFile() {
  selectedFile = null;
  elements.fileInput.value = "";
  elements.fileCard.hidden = true;
  elements.analyzeButton.disabled = true;
  hideError();
}

async function analyze() {
  if (!selectedFile) return;

  hideError();
  elements.analyzeButton.disabled = true;
  elements.emptyState.hidden = true;
  elements.results.hidden = true;
  elements.loadingState.hidden = false;

  const messages = elements.language.value === "zh"
    ? ["提取重要日期与行动", "核对原文依据", "识别不确定信息"]
    : ["Extracting dates and actions", "Checking source evidence", "Finding uncertainties"];
  let messageIndex = 0;
  elements.loadingMessage.textContent = messages[0];
  const messageTimer = setInterval(() => {
    messageIndex = (messageIndex + 1) % messages.length;
    elements.loadingMessage.textContent = messages[messageIndex];
  }, 1500);

  try {
    const dataUrl = await readAsDataUrl(selectedFile);
    const response = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fileName: selectedFile.name,
        mimeType: selectedFile.type,
        dataUrl,
        language: elements.language.value
      })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "分析失败，请重试。");
    renderResults(result);
  } catch (error) {
    showError(error.message);
    elements.emptyState.hidden = false;
  } finally {
    clearInterval(messageTimer);
    elements.loadingState.hidden = true;
    elements.analyzeButton.disabled = false;
  }
}

function renderResults(data) {
  const zh = elements.language.value === "zh";
  const urgencyLabels = zh
    ? { low: "普通", medium: "需留意", high: "优先处理" }
    : { low: "Low priority", medium: "Review soon", high: "High priority" };

  elements.results.innerHTML = `
    <div class="result-top">
      <div>
        <div class="result-kicker">${escapeHtml(data.documentType)}</div>
        <h2>${escapeHtml(data.summary)}</h2>
      </div>
      <span class="urgency urgency-${escapeHtml(data.urgency)}">${urgencyLabels[data.urgency]}</span>
    </div>
    ${data.demo ? `<div class="demo-note">${zh ? "当前为示例模式。添加 OPENAI_API_KEY 后即可分析真实文件。" : "Demo mode is active. Add OPENAI_API_KEY to analyze the uploaded document."}</div>` : ""}

    <section class="result-section">
      <h3 class="section-title"><span>✓</span>${zh ? "下一步行动" : "Next actions"}</h3>
      ${data.actions.length ? data.actions.map((action) => `
        <article class="action-card">
          <div class="action-main"><span class="check">✓</span><div><strong>${escapeHtml(action.task)}</strong>${action.deadline ? `<span class="deadline">${zh ? "截止：" : "Due: "}${escapeHtml(action.deadline)}</span>` : ""}</div></div>
          <blockquote class="evidence">“${escapeHtml(action.evidence)}”</blockquote>
        </article>`).join("") : `<p>${zh ? "没有发现明确的行动要求。" : "No explicit action was found."}</p>`}
    </section>

    <section class="result-section">
      <h3 class="section-title"><span>i</span>${zh ? "关键信息" : "Key details"}</h3>
      <div class="details-grid">
        ${data.keyDetails.map((detail) => `<article class="detail-card"><label>${escapeHtml(detail.label)}</label><strong>${escapeHtml(detail.value)}</strong><small>“${escapeHtml(detail.evidence)}”</small></article>`).join("")}
      </div>
    </section>

    ${data.questions.length ? `<section class="result-section"><h3 class="section-title"><span>?</span>${zh ? "建议询问" : "Questions to ask"}</h3><ul class="question-list">${data.questions.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul></section>` : ""}
    ${data.uncertainties.length ? `<section class="result-section"><h3 class="section-title"><span>!</span>${zh ? "尚不确定" : "Uncertainties"}</h3><ul class="uncertainty-list">${data.uncertainties.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul></section>` : ""}
    <p class="disclaimer">${escapeHtml(data.disclaimer)}</p>
  `;
  elements.results.hidden = false;
}

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("无法读取文件。"));
    reader.readAsDataURL(file);
  });
}

function showError(message) {
  elements.errorMessage.textContent = message;
  elements.errorMessage.hidden = false;
}

function hideError() { elements.errorMessage.hidden = true; }
function formatBytes(bytes) { return bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`; }
function escapeHtml(value = "") {
  return String(value).replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]);
}
