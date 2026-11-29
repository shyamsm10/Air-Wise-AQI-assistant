// ClearSky's browser logic: submit household preferences and render API guidance.
const form = document.querySelector("#profile-form");
const toast = document.querySelector("#toast");
const cityInput = document.querySelector("#city");
const cityLabel = document.querySelector("#city-label");
let toastTimer;

// Render text using textContent so user input is never interpreted as HTML.
function showRecommendations(data) {
  document.querySelector("#aqi-number").textContent = data.aqi;
  document.querySelector("#aqi-label").textContent = data.aqi_label;
  document.querySelector("#city-label").textContent = `${data.city}, India`;
  cityLabel.title = "Example city reading";
  document.querySelector("#aqi-note").textContent = data.aqi_note;
  document.querySelector("#personal-focus").textContent = data.focus;
  document.querySelector("#disclaimer").textContent = data.disclaimer;
  document.querySelector("#impact-copy").textContent = data.daily_impact;

  // Each suggestion card is built from the backend's transparent rule output.
  const container = document.querySelector("#suggestions");
  container.replaceChildren();
  for (const item of data.suggestions) {
    const card = document.createElement("article");
    card.className = "suggestion-card";
    const head = document.createElement("div");
    head.className = "suggestion-head";
    const icon = document.createElement("span");
    icon.className = "suggestion-icon";
    icon.textContent = item.icon;
    const category = document.createElement("span");
    category.className = "suggestion-category";
    category.textContent = item.category.toUpperCase();
    head.append(icon, category);
    const title = document.createElement("h3");
    title.textContent = item.title;
    const detail = document.createElement("p");
    detail.textContent = item.detail;
    const impact = document.createElement("div");
    impact.className = "impact-line";
    const label = document.createElement("strong");
    label.textContent = "WHY IT HELPS  ";
    impact.append(label, document.createTextNode(item.impact));
    card.append(head, title, detail, impact);
    container.append(card);
  }
}

async function refreshGuidance(event) {
  event?.preventDefault();
  const params = new URLSearchParams({
    city: cityInput.value.trim() || "Delhi",
    household: document.querySelector("#household").value,
    commute: document.querySelector("#commute").value,
    concern: document.querySelector("#concern").value,
  });
  const button = form.querySelector("button[type=submit]");
  button.disabled = true;
  button.firstChild.textContent = "Finding your steps… ";
  try {
    const response = await fetch(`/api/recommendations?${params}`);
    if (!response.ok) throw new Error("The guide is unavailable right now.");
    showRecommendations(await response.json());
    const city = cityInput.value.trim() || "Delhi";
    document.querySelector("#city-label").textContent = `${city}, India`;
    showToast("Your daily ideas have been updated.");
  } catch (error) {
    showToast("Could not reach the local guide. Please try again.");
  } finally {
    button.disabled = false;
    button.firstChild.textContent = "✳ Find my small steps ";
  }
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
}

form.addEventListener("submit", refreshGuidance);

// Load a sensible starting dashboard when the local page opens.
refreshGuidance();

// The location chip makes the city field easy to find on smaller screens.
document.querySelector("#city-chip").addEventListener("click", () => {
  cityInput.focus();
  document.querySelector("#profile-form").scrollIntoView({ behavior: "smooth", block: "center" });
});
