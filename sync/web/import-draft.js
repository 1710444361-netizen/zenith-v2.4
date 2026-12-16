// Pass the form in tab storage. Existing local drafts are left intact.
const observer = new MutationObserver(() => {
  const form = document.getElementById("form");
  if (!form) return;
  observer.disconnect();
  const send = document.createElement("button");
  send.type = "button";
  send.textContent = "同步到 App";
  send.onclick = () => {
    if (!form.reportValidity()) return;
    const draft = { route: new URLSearchParams(location.search).get("route") };
    for (const key of [
      "date",
      "start",
      "days",
      "people",
      "hours",
      "rest",
      "memo",
    ])
      draft[key] = document.getElementById(key).value;
    draft.gear = Array.from(
      form.querySelectorAll("#gear input:checked"),
      (input) => input.value,
    ).join("、");
    try {
      sessionStorage.setItem("zenith.handoff", JSON.stringify(draft));
      location.href = "sync.html?draft=1";
    } catch {
      document.getElementById("msg").textContent = "请允许本机存储后重试";
    }
  };
  document.getElementById("download").before(send);
});
observer.observe(document.getElementById("app"), {
  childList: true,
  subtree: true,
});
