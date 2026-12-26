(() => {
  const palette = {
    background: "#0B1014",
    panel: "#111B24",
    text: "#D7DEE4",
    muted: "#8593A0",
    grid: "#1B2530",
    amber: "#E8A33D",
    amberBright: "#FFC46B",
  };
  const chartFont = { family: '"Instrument Sans", sans-serif', size: 12 };

  const initialize = () => {
    if (!window.Chart) return;
    const ChartConstructor = window.Chart;
    ChartConstructor.defaults.color = palette.muted;
    ChartConstructor.defaults.font.family = chartFont.family;
    ChartConstructor.defaults.font.size = chartFont.size;
    ChartConstructor.defaults.borderColor = palette.grid;
    ChartConstructor.defaults.plugins.legend.labels.color = palette.text;
    ChartConstructor.defaults.plugins.legend.labels.usePointStyle = true;
    ChartConstructor.defaults.plugins.tooltip.backgroundColor = palette.panel;
    ChartConstructor.defaults.plugins.tooltip.titleColor = palette.text;
    ChartConstructor.defaults.plugins.tooltip.bodyColor = palette.text;
    ChartConstructor.defaults.plugins.tooltip.borderColor = palette.grid;
    ChartConstructor.defaults.plugins.tooltip.borderWidth = 1;
    ChartConstructor.defaults.plugins.tooltip.titleFont = chartFont;
    ChartConstructor.defaults.plugins.tooltip.bodyFont = chartFont;

    document.querySelectorAll("[data-recipe-chart]").forEach((container) => {
      if (container.dataset.chartReady) return;
      const dataElement = container.querySelector(".recipe-chart-data");
      const canvas = container.querySelector("canvas");
      if (!dataElement || !canvas) return;
      try {
        const config = JSON.parse(dataElement.textContent);
        const suppliedOptions = config.options || {};
        const scales = {};
        Object.entries(suppliedOptions.scales || {}).forEach(([name, scale]) => {
          scales[name] = {
            ...scale,
            grid: { color: palette.grid, ...scale.grid },
            ticks: { color: palette.muted, font: chartFont, ...scale.ticks },
            title: { color: palette.muted, font: chartFont, ...scale.title },
          };
        });
        new ChartConstructor(canvas, {
          ...config,
          options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: { duration: 250 },
            interaction: { mode: "index", intersect: false },
            ...suppliedOptions,
            scales,
          },
        });
        container.dataset.chartReady = "true";
      } catch (error) {
        console.error("Recipe chart failed to initialize", error);
        container.classList.add("recipe-chart-error");
      }
    });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize, { once: true });
  } else {
    initialize();
  }
})();
