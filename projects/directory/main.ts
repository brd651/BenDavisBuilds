const theme = document.querySelector("select")!,
  key = "bdb.projects.theme";
try {
  theme.value = localStorage.getItem(key) || "dark";
} catch {}
function apply() {
  document.documentElement.dataset.theme = theme.value || "dark";
}
apply();
theme.onchange = () => {
  apply();
  try {
    localStorage.setItem(key, theme.value);
  } catch {}
};
