const items = document.querySelector("#items")!;
function fallback(message: string) {
  document.querySelector("main")!.hidden = false;
  items.textContent = message;
  const link = document.createElement("a");
  link.href = "/";
  link.textContent = "Return to Projects";
  items.append(link);
}
if (matchMedia("(pointer:coarse) and (hover:none)").matches || innerWidth < 600)
  fallback(
    "Inside the System is a 3D adventure for desktop. Open this link on a computer with a keyboard, mouse and WebGL.",
  );
else
  import("./game.ts")
    .then((m) => m.start())
    .catch((e) => {
      console.error(e);
      fallback(
        "The city could not load. Check your connection and enable hardware acceleration with WebGL, then refresh.",
      );
    });
