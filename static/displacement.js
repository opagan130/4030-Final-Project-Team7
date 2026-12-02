
function drawDisplacementPlot() {

    const container = d3.select("#displacementPlot");
    container.selectAll("*").remove();

    if (!currentData.length) return;

    const start = Number(startFrame.value);
    const end = Number(endFrame.value);

    // Group observations by Track ID
    const tracks = d3.group(
        currentData.filter(d =>
            d.track_id !== null &&
            d.track_id !== "" &&
            Number.isFinite(Number(d.track_id)) &&
            Number(d.frame_t) >= start &&
            Number(d.frame_t) <= end
        ),
        d => Number(d.track_id)
    );

    // Calculate aggregated movement statistics
    const trackStats = [];

    tracks.forEach((rows, trackId) => {

        const movements = rows.filter(d =>
            validMovement(d) &&
            Number(d.frame_t) < end
        );

        if (movements.length === 0) return;

        const totalDistance = d3.sum(movements, d => {

            const dx = Number(d.position_x_t_plus_1) -
                       Number(d.position_x_t);

            const dy = Number(d.position_y_t_plus_1) -
                       Number(d.position_y_t);

            return Math.hypot(dx, dy);
        });

        const firstFrame = d3.min(rows, d => Number(d.frame_t));
        const lastFrame = d3.max(rows, d => Number(d.frame_t));

        trackStats.push({
            trackId: trackId,
            duration: lastFrame - firstFrame,
            totalDistance: totalDistance,
            averageDisplacement: totalDistance / movements.length
        });
    });

    if (trackStats.length === 0) {
        container.text("No valid movement in this frame range.");
        return;
    }

    // Chart dimensions
    const width = Math.max(300, container.node().clientWidth);
    const height = container.node().clientHeight;

    const margin = {
        top: 8,
        right: 15,
        bottom: 30,
        left: 55
    };

    const svg = container.append("svg")
        .attr("width", "100%")
        .attr("height", "100%")
        .attr("viewBox", `0 0 ${width} ${height}`);

    // X-axis: Track duration
    const x = d3.scaleLinear()
        .domain([0, Math.max(1, d3.max(trackStats, d => d.duration))])
        .nice()
        .range([margin.left, width - margin.right]);

    // Y-axis: Average displacement
    const y = d3.scaleLinear()
        .domain([
            0,
            Math.max(1, d3.max(trackStats, d => d.averageDisplacement))
        ])
        .nice()
        .range([height - margin.bottom, margin.top]);

    // Horizontal grid lines
    svg.append("g")
        .attr("transform", `translate(${margin.left},0)`)
        .call(
            d3.axisLeft(y)
                .ticks(5)
                .tickSize(-(width - margin.left - margin.right))
                .tickFormat("")
        )
        .call(g => g.select(".domain").remove())
        .call(g => g.selectAll("line")
            .attr("stroke", "#e8e3eb"));

    // Draw X-axis
    svg.append("g")
        .attr("transform", `translate(0,${height - margin.bottom})`)
        .call(d3.axisBottom(x).ticks(6));

    // Draw Y-axis
    svg.append("g")
        .attr("transform", `translate(${margin.left},0)`)
        .call(d3.axisLeft(y).ticks(5));

    // Draw one dot for each track
    svg.selectAll(".displacement-dot")
        .data(trackStats)
        .join("circle")
        .attr("class", "displacement-dot")
        .attr("cx", d => x(d.duration))
        .attr("cy", d => y(d.averageDisplacement))
        .attr("r", d =>
            selectedTracks.includes(d.trackId) ? 4 : 2.5
        )
        .attr("fill", d => {

            const index = selectedTracks.indexOf(d.trackId);

            return index >= 0
                ? highlightColors[index % highlightColors.length]
                : "#CC5895";
        })
        .attr("opacity", d =>
            selectedTracks.includes(d.trackId) ? 1 : 0.55
        )
        .attr("stroke", d =>
            selectedTracks.includes(d.trackId) ? "#632d4f" : "none"
        )
        .style("cursor", "pointer")

        // Highlight dots on hover
        .on("mouseover", function() {
            d3.select(this)
                .attr("r", 7)
                .attr("opacity", 1);
        })

        .on("mouseout", function(event, d) {
            d3.select(this)
                .attr("r",
                    selectedTracks.includes(d.trackId) ? 4 : 2.5
                )
                .attr("opacity",
                    selectedTracks.includes(d.trackId) ? 1 : 0.55
                );
        })

        // Select a track and display its trajectory
        .on("click", async function(event, d) {

            if (!selectedTracks.includes(d.trackId)) {
                selectedTracks.push(d.trackId);
            }

            renderSelectedTracks();
            renderTrackOptions();

            await updateGraph();

            showTrackDetails(d.trackId);
        })

        // Display track statistics on hover
        .append("title")
        .text(d =>
            `Track ID: ${d.trackId}\n` +
            `Duration: ${d.duration} frames\n` +
            `Average Displacement: ${d.averageDisplacement.toFixed(2)} px/frame\n` +
            `Total Movement: ${d.totalDistance.toFixed(2)} px`
        );

    // Keep selected dots above unselected dots
    svg.selectAll(".displacement-dot")
        .filter(d => selectedTracks.includes(d.trackId))
        .raise();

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
        .attr("font-size", 8)
        .text("Avg. Displacement");
}
