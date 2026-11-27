document.addEventListener("DOMContentLoaded", () => {
  
  const methodSelector = document.getElementById("measurementMethod");

  const bodySection = document.getElementById("bodyMeasurements");

  const blockSection = document.getElementById("blockMeasurements");

  methodSelector.addEventListener("change", () => {

    if (methodSelector.value === "body") {

      bodySection.hidden = false;
      blockSection.hidden = true;

    } else {

      bodySection.hidden = true;
      blockSection.hidden = false;

    }

  });
  const button = document.getElementById("generateButton");
  const status = document.getElementById("status");

  button.addEventListener("click", () => {

    try {

      const method = document.getElementById("measurementMethod").value;

const unit = document.getElementById("unit").value;

let measurements;

if (method === "body") {

  measurements = {
    unit: unit,
    chest: Number(document.getElementById("chest").value),
    waist: Number(document.getElementById("waist").value),
    shoulder: Number(document.getElementById("shoulder").value),
    neck: Number(document.getElementById("neck").value),
    shirtLength: Number(document.getElementById("shirtLength").value),
    sleeve: Number(document.getElementById("sleeve").value)
  };

} else {

  measurements = {
    unit: unit,
    chest: Number(document.getElementById("blockChestWidth").value) * 4,
    shoulder: Number(document.getElementById("blockShoulder").value),
    neck: Number(document.getElementById("blockNeckWidth").value) * 6,
    shirtLength: Number(document.getElementById("blockLength").value),
    waist: 0,
    sleeve: 0
  };

}

      if (document.getElementById("garmentType").value !== "shirt") {
        throw new Error(
          "Shirt drafting is currently the only available garment engine."
        );
      }

      const result = window.ShirtPatternEngine.calculate(
        measurements,
        { ease: 4 }
      );

      const svg = window.ShirtPatternEngine.generateSVG(result);

      document.getElementById("patternDimensions").innerHTML = `
        <p>Pattern width: ${result.calculated.quarterWidth.toFixed(2)} inches</p>
        <p>Pattern length: ${result.calculated.length.toFixed(2)} inches</p>
        <p>Neck width: ${result.calculated.neckWidth.toFixed(2)} inches</p>
        <p>Armhole depth: ${result.calculated.armholeDepth.toFixed(2)} inches</p>
      `;

      document.getElementById("patternCanvas").innerHTML = svg;

      document.getElementById("patternResult").hidden = false;

      status.textContent = "Pattern calculation completed successfully.";

      status.style.color = "green";

      document.getElementById("patternResult").scrollIntoView({
        behavior: "smooth"
      });

    } catch (error) {

      status.textContent = error.message;
      status.style.color = "red";

    }

  });

});
