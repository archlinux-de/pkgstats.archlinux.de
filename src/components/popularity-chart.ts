import type { TooltipModel } from "chart.js";

interface ChartData {
    labels: number[];
    datasets: { label: string; data: (number | null)[]; hidden?: boolean }[];
}

const isSmallScreen = window.matchMedia(
    "(pointer: coarse) and (max-width: 768px)",
).matches;

const colors = [
    "#08c",
    "#dc3545",
    "#198754",
    "#ffc107",
    "#0dcaf0",
    "#d63384",
    "#ff9800",
    "#434434",
    "#673ab7",
    "#adb5bd",
    "#8bc34a",
    "#3f51b5",
    "#ffeb3b",
    "#ff5722",
    "#795548",
];

function renderYearMonth(yearMonth: number | string): string {
    const s = yearMonth.toString();
    return `${s.substring(0, 4)}-${s.substring(4, 6)}`;
}

function clamp(value: number, min: number, max: number) {
    return Math.max(min, Math.min(value, max));
}

function renderBarTooltip(tooltip: TooltipModel<"bar">) {
    return (tooltip.dataPoints[0].raw as number).toFixed(2);
}

function renderLineTooltip(tooltip: TooltipModel<"line">) {
    const rows = tooltip.dataPoints
        .map((item) => {
            const color = colors[item.datasetIndex % colors.length];
            return `<tr>
                <td style="color:${color}">&#9679;</td>
                <td>${item.dataset.label}</td>
                <td>${(item.raw as number).toFixed(2)}</td>
            </tr>`;
        })
        .join("");

    return `<div class="chart-tooltip-title">${renderYearMonth(tooltip.title[0])}</div><table>${rows}</table>`;
}

function generateLegendLabels(textColor: string, gridColor: string) {
    return (chart: {
        data: { datasets: { label?: string }[] };
        isDatasetVisible(index: number): boolean;
    }) => {
        return chart.data.datasets.map((ds, i) => {
            const hidden = !chart.isDatasetVisible(i);
            const color = colors[i % colors.length];
            return {
                text: ds.label ?? "",
                fontColor: hidden ? gridColor : textColor,
                fillStyle: hidden ? "transparent" : color,
                strokeStyle: hidden ? gridColor : color,
                lineWidth: 1,
                hidden: false,
                datasetIndex: i,
            };
        });
    };
}

const legendPaddingPlugin = {
    id: "legendPadding",
    beforeInit(chart: { legend?: { fit(): void; height: number } }) {
        const legend = chart.legend;
        if (!legend) {
            return;
        }
        const originalFit = legend.fit.bind(legend);
        legend.fit = function () {
            originalFit();
            this.height += 16;
        };
    },
};

class PopularityChart extends HTMLElement {
    private readonly tooltip = document.createElement("div");
    private caretX = 0;
    private caretY = 0;

    private readonly positionTooltip = () => {
        const el = this.tooltip;
        const chart = this.getBoundingClientRect();
        const viewport = document.documentElement;
        const margin = 8;
        const availableHeight = viewport.clientHeight - 2 * margin;
        const scale = Math.min(1, availableHeight / el.offsetHeight);
        const width = el.offsetWidth * scale;
        const height = el.offsetHeight * scale;

        // Express the viewport edges in the chart's coordinate system.
        const minLeft = margin - chart.left;
        const maxLeft = viewport.clientWidth - margin - chart.left - width;
        const minTop = margin - chart.top;
        const maxTop = minTop + availableHeight - height;
        const left = clamp(this.caretX - width / 2, minLeft, maxLeft);
        const above = this.caretY - height;
        const top = clamp(
            above >= minTop ? above : this.caretY,
            minTop,
            maxTop,
        );

        el.style.transform = `translate(${left}px, ${top}px) scale(${scale})`;
    };

    private tooltipHandler<T extends "bar" | "line">(
        render: (tooltip: TooltipModel<T>) => string,
    ) {
        if (isSmallScreen) {
            return;
        }

        return ({ tooltip }: { tooltip: TooltipModel<T> }) => {
            if (tooltip.opacity === 0) {
                this.hideTooltip();
                return;
            }

            this.caretX = tooltip.caretX;
            this.caretY = tooltip.caretY;
            this.tooltip.innerHTML = render(tooltip);
            if (this.tooltip.hidden) {
                this.tooltip.hidden = false;
                window.addEventListener("scroll", this.positionTooltip);
                window.addEventListener("resize", this.positionTooltip);
            }
            this.positionTooltip();
        };
    }

    private hideTooltip() {
        this.tooltip.hidden = true;
        window.removeEventListener("scroll", this.positionTooltip);
        window.removeEventListener("resize", this.positionTooltip);
    }

    disconnectedCallback() {
        this.hideTooltip();
    }

    connectedCallback() {
        const script = this.querySelector('script[type="application/json"]');
        if (!script?.textContent) {
            console.error("popularity-chart: script textContent is missing.");
            return;
        }

        let data: ChartData;
        try {
            data = JSON.parse(script.textContent);
        } catch (error) {
            console.error("popularity-chart: Failed to parse data:", error);
            return;
        }

        if (!data.labels?.length) {
            console.error(
                "popularity-chart: data labels are missing or empty.",
            );
            return;
        }

        const canvas = document.createElement("canvas");
        canvas.width = 1280;
        canvas.height = 720;
        this.tooltip.className = "chart-tooltip";
        this.tooltip.hidden = true;
        this.append(canvas, this.tooltip);

        const style = getComputedStyle(document.documentElement);
        const textColor = style.getPropertyValue("--bs-body-color");
        const gridColor = style.getPropertyValue("--bs-border-color");

        if (data.labels.length < 6) {
            this.drawBarChart(canvas, data, textColor, gridColor);
        } else {
            this.drawLineChart(canvas, data, textColor, gridColor);
        }
    }

    private async drawBarChart(
        canvas: HTMLCanvasElement,
        data: ChartData,
        textColor: string,
        gridColor: string,
    ) {
        const {
            Chart,
            BarElement,
            BarController,
            CategoryScale,
            LinearScale,
            Tooltip,
        } = await import("chart.js");

        Chart.register(
            BarElement,
            BarController,
            CategoryScale,
            LinearScale,
            Tooltip,
        );

        const lastIndex = data.labels.length - 1;
        const barData = {
            labels: data.datasets.map((ds) => ds.label),
            datasets: [
                {
                    label: renderYearMonth(data.labels[lastIndex]),
                    data: data.datasets.map((ds) => ds.data[lastIndex] ?? 0),
                    backgroundColor: colors.slice(0, data.datasets.length),
                },
            ],
        };

        new Chart(canvas, {
            type: "bar",
            data: barData,
            options: {
                indexAxis: "y",
                animation: false,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        enabled: false,
                        external: this.tooltipHandler(renderBarTooltip),
                    },
                },
                scales: {
                    x: {
                        min: 0,
                        max: 100,
                        border: { color: gridColor },
                        grid: { color: gridColor },
                        ticks: { color: textColor },
                        title: {
                            display: true,
                            text: "Popularity (%)",
                            color: textColor,
                        },
                    },
                    y: {
                        border: { color: gridColor },
                        grid: { display: false },
                        ticks: { color: textColor },
                    },
                },
            },
        });
    }

    private async drawLineChart(
        canvas: HTMLCanvasElement,
        data: ChartData,
        textColor: string,
        gridColor: string,
    ) {
        const {
            Chart,
            LineElement,
            PointElement,
            LineController,
            CategoryScale,
            LinearScale,
            Legend,
            Tooltip,
        } = await import("chart.js");

        Chart.register(
            LineElement,
            PointElement,
            LineController,
            CategoryScale,
            LinearScale,
            Legend,
            Tooltip,
        );

        new Chart(canvas, {
            type: "line",
            data,
            plugins: [legendPaddingPlugin],
            options: {
                animation: false,
                maintainAspectRatio: false,
                interaction: isSmallScreen
                    ? undefined
                    : { mode: "index" as const, intersect: false },
                plugins: {
                    tooltip: {
                        enabled: false,
                        itemSort: isSmallScreen
                            ? undefined
                            : (a, b) => (b.raw as number) - (a.raw as number),
                        external: this.tooltipHandler(renderLineTooltip),
                    },
                    legend: {
                        display: data.datasets.length > 1,
                        align: isSmallScreen ? "start" : "center",
                        labels: {
                            color: textColor,
                            boxWidth: 11,
                            boxHeight: 11,
                            font: isSmallScreen ? { size: 11 } : undefined,
                            generateLabels: generateLegendLabels(
                                textColor,
                                gridColor,
                            ),
                        },
                    },
                },
                normalized: true,
                scales: {
                    x: {
                        border: { color: gridColor },
                        ticks: {
                            callback(val) {
                                return renderYearMonth(
                                    this.getLabelForValue(val as number),
                                );
                            },
                            color: textColor,
                            autoSkipPadding: 30,
                        },
                        grid: { display: false, color: gridColor },
                    },
                    y: {
                        type: "linear",
                        min: 0,
                        border: { color: gridColor },
                        grid: { color: gridColor },
                        ticks: { color: textColor },
                        title: {
                            display: true,
                            text: "Popularity (%)",
                            color: textColor,
                        },
                    },
                },
                elements: {
                    line: {
                        borderColor: colors,
                        borderWidth: isSmallScreen ? 1.5 : 3,
                    },
                    point: {
                        radius: 0,
                        hoverRadius: isSmallScreen ? 0 : 4,
                        hoverBackgroundColor: textColor,
                    },
                },
            },
        });
    }
}

customElements.define("popularity-chart", PopularityChart);
