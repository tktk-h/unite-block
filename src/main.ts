const canvas = document.getElementById("game") as HTMLCanvasElement;
canvas.width = 350;
canvas.height = 600;
const ctx = canvas.getContext("2d")!;
ctx.fillStyle = "#ff7a8a";
ctx.font = "24px sans-serif";
ctx.fillText("Chain Pop: setup OK", 30, 60);
