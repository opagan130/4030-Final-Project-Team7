let divisionData = [];
let divisionSequence = "";

// Load data for the selected sequence
async function loadDivisionData() {
    const sequence = document.getElementById("sequence").value;

    if (!sequence) return;

    const data = await d3.csv(
        "GT/" + encodeURIComponent(sequence)
    );

    if (sequence !== document.getElementById("sequence").value) {
        return;
    }

    divisionData = data;
    divisionSequence = sequence;

    drawDivisionChart();
}

// Create the cell division bar chart
function drawDivisionChart() {
    if (!divisionData.length) return;

    const sequence = document.getElementById("sequence").value;

    if (sequence !== divisionSequence) return;

    const container = d3.select("#divisionPlot");
    container.selectAll("*").remove();

    const start = Number(document.getElementById("startFrame").value);
    const end = Number(document.getElementById("endFrame").value);

    if (start > end) return;

    // Find cell division events in the selected frame range
    const divisions = divisionData.filter(d =>
        String(d.IS_DIVISION).toLowerCase() === "true" &&
        +d.frame_t >= start &&
        +d.frame_t <= end
    );

    // Group division events into 50-frame intervals
    const bins = [];

    for (let frame = start; frame <= end; frame += 50) {
        const lastFrame = Math.min(frame + 49, end);

        const count = divisions.filter(d =>
            +d.frame_t >= frame &&
            +d.frame_t <= lastFrame
        ).length;

        bins.push({
            range: `${frame}-${lastFrame}`,
            count: count
        });
    }

    // Display total division events
    container.append("p")
        .attr("class", "division-summary")
        .text(`Total Division Events: ${divisions.length}`);

    // Chart dimensions
    const margin = {
        top: 25,
        right: 25,
        bottom: 60,
        left: 65
    };

    const width = Math.max(
        320,
        container.node().clientWidth
    ) - margin.left - margin.right;

    const height = 300 - margin.top - margin.bottom;

    const svg = container.append("svg")
        .attr("width", "100%")
        .attr("viewBox", `0 0 ${
            width + margin.left + margin.right
        } ${height + margin.top + margin.bottom}`)
        .append("g")
        .attr("transform",
            `translate(${margin.left},${margin.top})`
        );

    // X-axis scale
    const x = d3.scaleBand()
        .domain(bins.map(d => d.range))
        .range([0, width])
        .padding(0.25);

    // Y-axis scale
    const maxCount = Math.max(1, d3.max(bins, d => d.count));

    const y = d3.scaleLinear()
        .domain([0, maxCount])
        .nice()
        .range([height, 0]);

    // X-axis
    svg.append("g")
        .attr("transform", `translate(0,${height})`)
        .call(d3.axisBottom(x));

    // Y-axis
    svg.append("g")
        .call(d3.axisLeft(y)
            .ticks(Math.min(maxCount, 6))
            .tickFormat(d3.format("d"))
        );

    // Draw bars
    svg.selectAll(".division-bar")
        .data(bins)
        .join("rect")
        .attr("class", "division-bar")
        .attr("x", d => x(d.range))
        .attr("y", d => y(d.count))
        .attr("width", x.bandwidth())
        .attr("height", d => height - y(d.count))
        .attr("fill", "#CC5895")
        .attr("rx", 3)
        .on("mouseover", function() {
            d3.select(this).attr("fill", "#963B70");
        })
        .on("mouseout", function() {
            d3.select(this).attr("fill", "#CC5895");
        })
        .append("title")
        .text(d =>
            `Frames: ${d.range}\nDivision Events: ${d.count}`
        );

    // Display counts above bars
    svg.selectAll(".division-count")
        .data(bins)
        .join("text")
        .attr("x", d => x(d.range) + x.bandwidth() / 2)
        .attr("y", d => y(d.count) - 7)
        .attr("text-anchor", "middle")
        .attr("font-size", "12px")
        .text(d => d.count);

    // X-axis label
    svg.append("text")
        .attr("x", width / 2)
        .attr("y", height + 45)
        .attr("text-anchor", "middle")
        .text("Frame Range");

    // Y-axis label
    svg.append("text")
        .attr("transform", "rotate(-90)")
        .attr("x", -height / 2)
        .attr("y", -45)
        .attr("text-anchor", "middle")
        .text("Number of Division Events");
}

document.getElementById("updateBtn")
    .addEventListener("click", drawDivisionChart);

document.getElementById("startSlider")
    .addEventListener("input", drawDivisionChart);

document.getElementById("endSlider")
    .addEventListener("input", drawDivisionChart);

document.getElementById("startFrame")
    .addEventListener("change", drawDivisionChart);

document.getElementById("endFrame")
    .addEventListener("change", drawDivisionChart);