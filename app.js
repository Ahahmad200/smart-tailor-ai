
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

      const method = methodSelector.value;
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
          method: "block",
          unit: unit,

          frontChestWidth: Number(document.getElementById("frontChestWidth").value),
          backChestWidth: Number(document.getElementById("backChestWidth").value),

          frontWaistWidth: Number(document.getElementById("frontWaistWidth").value),
          backWaistWidth: Number(document.getElementById("backWaistWidth").value),
          waistlineDepth: Number(document.getElementById("waistlineDepth").value),

          blockLength: Number(document.getElementById("blockLength").value),
          blockShoulder: Number(document.getElementById("blockShoulder").value),
          frontShoulderLength: Number(document.getElementById("frontShoulderLength").value),
          backShoulderLength: Number(document.getElementById("backShoulderLength").value),

          blockNeckWidth: Number(document.getElementById("blockNeckWidth").value),
          frontNeckDepth: Number(document.getElementById("frontNeckDepth").value),
          backNeckDepth: Number(document.getElementById("backNeckDepth").value),

          blockArmholeDepth: Number(document.getElementById("blockArmholeDepth").value),
          frontArmholeDepth: Number(document.getElementById("frontArmholeDepth").value),
          backArmholeDepth: Number(document.getElementById("backArmholeDepth").value),

          sleeveLength: Number(document.getElementById("sleeveLength").value),
          bicepCircumference: Number(document.getElementById("bicepCircumference").value),
          wristCircumference: Number(document.getElementById("wristCircumference").value),
          sleeveCapHeight: Number(document.getElementById("sleeveCapHeight").value)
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

      if (result.method === "block") {

        document.getElementById("patternDimensions").innerHTML = `
          <h3>Men's Bodice Block Dimensions</h3>

          <h4>Front Bodice</h4>
          <p>Chest width: ${result.calculated.frontChestWidth.toFixed(2)} ${result.unit}</p>
          <p>Waist width: ${result.calculated.frontWaistWidth.toFixed(2)} ${result.unit}</p>
          <p>Shoulder length: ${result.calculated.frontShoulderLength.toFixed(2)} ${result.unit}</p>
          <p>Neck depth: ${result.calculated.frontNeckDepth.toFixed(2)} ${result.unit}</p>
          <p>Armhole depth: ${result.calculated.frontArmholeDepth.toFixed(2)} ${result.unit}</p>

          <h4>Back Bodice</h4>
          <p>Chest width: ${result.calculated.backChestWidth.toFixed(2)} ${result.unit}</p>
          <p>Waist width: ${result.calculated.backWaistWidth.toFixed(2)} ${result.unit}</p>
          <p>Shoulder length: ${result.calculated.backShoulderLength.toFixed(2)} ${result.unit}</p>
          <p>Neck depth: ${result.calculated.backNeckDepth.toFixed(2)} ${result.unit}</p>
          <p>Armhole depth: ${result.calculated.backArmholeDepth.toFixed(2)} ${result.unit}</p>

          <h4>Shared Measurements</h4>
          <p>Block length: ${result.calculated.length.toFixed(2)} ${result.unit}</p>
          <p>Waistline depth: ${result.calculated.waistlineDepth.toFixed(2)} ${result.unit}</p>
          <p>Full shoulder width: ${result.calculated.shoulder.toFixed(2)} ${result.unit}</p>
          <p>Neck circumference: ${result.calculated.neckCircumference.toFixed(2)} ${result.unit}</p>
          <p>Overall armhole depth: ${result.calculated.armholeDepth.toFixed(2)} ${result.unit}</p>

          <h4>Sleeve Measurements</h4>
          <p>Sleeve length: ${result.calculated.sleeveLength.toFixed(2)} ${result.unit}</p>
          <p>Bicep circumference: ${result.calculated.bicepCircumference.toFixed(2)} ${result.unit}</p>
          <p>Wrist circumference: ${result.calculated.wristCircumference.toFixed(2)} ${result.unit}</p>
          <p>Sleeve cap height: ${result.calculated.sleeveCapHeight.toFixed(2)} ${result.unit}</p>
        `;

      } else {

        document.getElementById("patternDimensions").innerHTML = `
          <p>Pattern width: ${result.calculated.quarterWidth.toFixed(2)} inches</p>
          <p>Pattern length: ${result.calculated.length.toFixed(2)} inches</p>
          <p>Neck width: ${result.calculated.neckWidth.toFixed(2)} inches</p>
          <p>Armhole depth: ${result.calculated.armholeDepth.toFixed(2)} inches</p>
        `;

      }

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
