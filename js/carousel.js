const track = document.querySelector(".carousel-track");
const slides = document.querySelectorAll(".carousel-slide");
const prevBtn = document.querySelector(".carousel-btn--prev");
const nextBtn = document.querySelector(".carousel-btn--next");
const dotsContainer = document.querySelector(".carousel-dots");

let current = 0;
let autoPlayTimer;

// Build dots
slides.forEach((_, i) => {
  const dot = document.createElement("span");
  dot.classList.add("dot");
  if (i === 0) dot.classList.add("active");
  dot.addEventListener("click", () => {
    goTo(i);
    resetAutoPlay();
  });
  dotsContainer.appendChild(dot);
});

function goTo(index) {
  // Loop around
  if (index < 0) index = slides.length - 1;
  if (index >= slides.length) index = 0;

  current = index;
  track.style.transform = `translateX(-${current * 100}%)`;
  document
    .querySelectorAll(".dot")
    .forEach((d, i) => d.classList.toggle("active", i === current));
}

function startAutoPlay() {
  autoPlayTimer = setInterval(() => {
    goTo(current + 1);
  }, 5000);
}

function resetAutoPlay() {
  clearInterval(autoPlayTimer);
  startAutoPlay();
}

prevBtn.addEventListener("click", () => {
  goTo(current - 1);
  resetAutoPlay();
});
nextBtn.addEventListener("click", () => {
  goTo(current + 1);
  resetAutoPlay();
});

goTo(0);
startAutoPlay();
