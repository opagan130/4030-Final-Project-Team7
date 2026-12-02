
async function initializeDurationPlot() {

    // Load the list of ground-truth CSV files
    const sequences = await d3.json("GT/sequences.json");

    // Load all CSV files and calculate track durations
    const results = await Promise.all(
        sequences.map(async function(sequence) {

            const data = await d3.csv("GT/" + sequence);

            // Group observations by Track ID
            const tracks = d3.group(
                data.filter(d =>
                    d.track_id.trim() !== "" &&
                    d.frame_t.trim() !== "" &&
                    Number.isFinite(+d.frame_t)
                ),
                d => d.track_id
            );

            // Calculate duration for each track
            return Array.from(tracks, function([trackID, rows]) {

                const firstFrame = d3.min(rows, d => +d.frame_t);
                const lastFrame = d3.max(rows, d => +d.frame_t);

                return {
                    sequence: sequence,
                    trackID: trackID,
                    duration: lastFrame - firstFrame
                };
            });
        })
    );

    const durations = results.flat();

    console.log("Total tracks:", durations.length);

    const durationFilter = document.getElementById("durationFilter");
    const videoSequence = document.getElementById("sequence");
    let durationResizeTimer;

    window.addEventListener("resize", () => {

        clearTimeout(durationResizeTimer);

        durationResizeTimer = setTimeout(
            updateDurationPlot,
            150
        );
    });

    // Update histogram based on selected filter
    function updateDurationPlot() {

        if (durationFilter.value === "all") {

            drawDurationPlot(durations);

        } else {

            const filteredData = durations.filter(d =>
                d.sequence === videoSequence.value
            );

            drawDurationPlot(filteredData);
        }
    }

    // Update when the histogram filter changes
    durationFilter.addEventListener("change", updateDurationPlot);

    // Update when the shared video sequence changes
    videoSequence.addEventListener("change", updateDurationPlot);

    // Display the initial histogram
    updateDurationPlot();
}

function drawDurationPlot(data) {

    // Clear the existing visualization
    const container = d3.select("#durationPlot");
    container.selectAll("*").remove();

    // Set chart dimensions
    const margin = {
        top: 10,
        right: 15,
        bottom: 35,
        left: 50
    };

    const width = Math.max(300, container.node().clientWidth);
    const height = Math.max(140, container.node().clientHeight);

    // Create SVG
    const svg = container.append("svg")
        .attr("viewBox", `0 0 ${width} ${height}`)
        .style("width", "100%")
        .style("height", "100%");

    // Create the X-axis scale
    const xScale = d3.scaleLinear()
        .domain([0, d3.max(data, d => d.duration)])
        .nice()
        .range([margin.left, width - margin.right]);

    // Create histogram bins
    const bins = d3.bin()
        .value(d => d.duration)
        .domain(xScale.domain())
        .thresholds(20)(data);

    // Create the Y-axis scale
    const yScale = d3.scaleLinear()
        .domain([0, d3.max(bins, d => d.length)])
        .nice()
        .range([height - margin.bottom, margin.top]);

    // Create tooltip
    const tooltip = container.append("div")
        .attr("class", "duration-tooltip")
        .style("opacity", 0);


    // Draw histogram bars
    let selectedBin = null;

    svg.selectAll("rect")
        .data(bins)
        .join("rect")
        .attr("x", d => xScale(d.x0) + 1)
        .attr("y", d => yScale(d.length))
        .attr("width", d =>
            Math.max(0, xScale(d.x1) - xScale(d.x0) - 2)
      )
      .attr("height", d =>
          yScale(0) - yScale(d.length)
      )
      .attr("fill", "#632d4f")
      .style("cursor", "pointer")

    // Click a bar to highlight matching trajectories
    .on("click", function(event, d) {

        const currentSequence =
            document.getElementById("sequence").value;

        // Find matching tracks in the current sequence
        const matchingTracks = d
            .filter(track => track.sequence === currentSequence)
            .map(track => Number(track.trackID));

        selectedBin = d;

        // Reset other bars
        svg.selectAll("rect")
            .attr("fill", "#632d4f");

        // Highlight selected bar
        d3.select(this)
            .attr("fill", "#d65a98");

        // Update Olivia's trajectory plot
        highlightDurationTracks(matchingTracks);
    })

    // Display tooltip when hovering
    .on("mouseover", function(event, d) {

        d3.select(this)
            .attr("fill", "#d65a98");

        tooltip
            .style("opacity", 1)
            .html(
                "<strong>Track Duration</strong><br>" +
                d.x0 + "–" + d.x1 + " frames<br>" +
                "Number of tracks: " + d.length
            );
    })

    // Move tooltip with the cursor
    .on("mousemove", function(event, d) {

        const [x, y] = d3.pointer(event, container.node());

        tooltip
            .style("left", (x + 12) + "px")
            .style("top", (y + 12) + "px");
    })

    // Restore bar color when cursor leaves
    .on("mouseout", function(event, d) {

        d3.select(this)
            .attr("fill",
                d === selectedBin ? "#d65a98" : "#632d4f"
            );

        tooltip.style("opacity", 0);
    });

    // Draw X-axis
    svg.append("g")
        .attr("transform",
            `translate(0, ${height - margin.bottom})`)
        .call(d3.axisBottom(xScale).ticks(6));

    // Draw Y-axis
    svg.append("g")
        .attr("transform",
            `translate(${margin.left}, 0)`)
        .call(d3.axisLeft(yScale).ticks(5));

    // X-axis label
    svg.append("text")
        .attr("x", (margin.left + width - margin.right) / 2)
        .attr("y", height - 5)
        .attr("text-anchor", "middle")
        .attr("font-size", 11)
        .text("Track Duration (Frames)");

    // Y-axis label
    svg.append("text")
        .attr("transform", "rotate(-90)")
        .attr("x", -(margin.top + height - margin.bottom) / 2)
        .attr("y", 13)
        .attr("text-anchor", "middle")
        .attr("font-size", 11)
        .text("Number of Tracks");
}


// Initialize the visualization
initializeDurationPlot().catch(function(error) {
    console.error("Error loading duration data:", error);

    d3.select("#durationPlot")
        .text("Unable to load track duration data.");
});
