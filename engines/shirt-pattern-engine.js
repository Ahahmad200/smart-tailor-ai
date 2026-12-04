
/*
 SMART TAILOR AI
 Shirt Pattern Calculation Engine
 Version 0.1
*/

const ShirtPatternEngine = {

  toInches(value, unit) {
    return unit === "cm" ? value / 2.54 : value;
  },

  calculate(measurements, options = {}) {

if (measurements.method === "block") {

  const requiredBlockFields = [
    "frontChestWidth",
    "backChestWidth",
    "frontWaistWidth",
    "backWaistWidth",
    "waistlineDepth",
    "blockLength",
    "blockShoulder",
    "frontShoulderLength",
    "backShoulderLength",
    "blockNeckWidth",
    "frontNeckDepth",
    "backNeckDepth",
    "blockArmholeDepth",
    "frontArmholeDepth",
    "backArmholeDepth",
    "sleeveLength",
    "bicepCircumference",
    "wristCircumference",
    "sleeveCapHeight"
  ];

  for (const field of requiredBlockFields) {

    if (
      typeof measurements[field] !== "number" ||
      !Number.isFinite(measurements[field]) ||
      measurements[field] <= 0
    ) {
      throw new Error("Please enter a valid " + field);
    }

  }

  const unit = measurements.unit || "in";
  const m = {};

  for (const field of requiredBlockFields) {
    m[field] = this.toInches(
      measurements[field],
      unit
    );
  }

  return {
    method: "block",
    unit: "in",

    calculated: {

      // Chest
      frontChestWidth: m.frontChestWidth,
      backChestWidth: m.backChestWidth,

      // Waist
      frontWaistWidth: m.frontWaistWidth,
      backWaistWidth: m.backWaistWidth,
      waistlineDepth: m.waistlineDepth,

      // Length and shoulders
      length: m.blockLength,
      shoulder: m.blockShoulder,
      frontShoulderLength: m.frontShoulderLength,
      backShoulderLength: m.backShoulderLength,

      // Neck
      neckCircumference: m.blockNeckWidth,
      neckWidth: m.blockNeckWidth,
      frontNeckDepth: m.frontNeckDepth,
      backNeckDepth: m.backNeckDepth,

      // Armhole
      armholeDepth: m.blockArmholeDepth,
      frontArmholeDepth: m.frontArmholeDepth,
      backArmholeDepth: m.backArmholeDepth,

      // Sleeve
      sleeveLength: m.sleeveLength,
      bicepCircumference: m.bicepCircumference,
      wristCircumference: m.wristCircumference,
      sleeveCapHeight: m.sleeveCapHeight
    },

    pieces: [
      {
        name: "Front Bodice",
        width: m.frontChestWidth,
        length: m.blockLength
      },
      {
        name: "Back Bodice",
        width: m.backChestWidth,
        length: m.blockLength
      }
    ]
  };

}

    const unit = measurements.unit || "in";

    const required = [
  "chest",
  "shoulder",
  "neck",
  "shirtLength"
];

if (measurements.chest <= 0 ||
    measurements.shoulder <= 0 ||
    measurements.neck <= 0 ||
    measurements.shirtLength <= 0) {

  throw new Error("Please provide valid measurements.");

}

    for (const field of required) {
      if (
        typeof measurements[field] !== "number" ||
        !Number.isFinite(measurements[field]) ||
        measurements[field] <= 0
      ) {
        throw new Error("Please enter a valid " + field);
      }
    }

    const m = {};

    for (const field of required) {
      m[field] = this.toInches(
        measurements[field],
        unit
      );
    }

    if (m.chest < 20 || m.chest > 80) {
      throw new Error("Please check the chest measurement.");
    }

    if (m.shoulder >= m.chest) {
      throw new Error("Please check the shoulder measurement.");
    }

    if (m.neck >= m.chest / 2) {
      throw new Error("Please check the neck measurement.");
    }

    const ease = options.ease ?? 4;

    const width = (m.chest + ease) / 4;

    const length = m.shirtLength;

    const neckWidth = m.neck / 6;

    const frontNeckDepth = Math.max(
      2.5,
      neckWidth + 0.5
    );

    const backNeckDepth = 1;

    const shoulderX = m.shoulder / 2;

    const shoulderY = 1.25;

    const armholeDepth = m.chest / 6 + 1.5;

    if (shoulderX <= neckWidth || shoulderX >= width) {
      throw new Error("Please review shoulder proportions.");
    }

    if (frontNeckDepth >= armholeDepth ||
        armholeDepth >= length) {
      throw new Error("Calculated proportions need review.");
    }

    return {
      unit: "in",

      calculated: {
        quarterWidth: width,
        length,
        neckWidth,
        frontNeckDepth,
        backNeckDepth,
        shoulderX,
        shoulderY,
        armholeDepth,
        ease
      },

      pieces: [
        {
          name: "Front Bodice",
          neckline: frontNeckDepth,
          width,
          length
        },
        {
          name: "Back Bodice",
          neckline: backNeckDepth,
          width,
          length
        }
      ]
    };
  },

  generateSVG(result) {
        if (result.method === "block") {

      const scale = 40;
      const margin = 40;
      const gap = 80;

      const frontWidth =
        result.calculated.frontChestWidth * scale;

      const backWidth =
        result.calculated.backChestWidth * scale;

      const height =
        result.calculated.length * scale;

      const canvasWidth =
        frontWidth + backWidth + gap + margin * 2;

      const canvasHeight =
        height + margin * 2 + 40;

      return `
        <svg xmlns="http://www.w3.org/2000/svg"
          width="${canvasWidth}"
          height="${canvasHeight}"
          viewBox="0 0 ${canvasWidth} ${canvasHeight}">

          <rect width="100%" height="100%" fill="white"/>

          <g transform="translate(${margin},${margin})">

            <rect
              width="${frontWidth}"
              height="${height}"
              fill="none"
              stroke="#172554"
              stroke-width="3"
            />

            <text
              x="${frontWidth / 2}"
              y="${height / 2}"
              text-anchor="middle"
              font-size="18"
              fill="#172554">
              FRONT BODICE
            </text>

          </g>

          <g transform="translate(${margin + frontWidth + gap},${margin})">

            <rect
              width="${backWidth}"
              height="${height}"
              fill="none"
              stroke="#172554"
              stroke-width="3"
            />

            <text
              x="${backWidth / 2}"
              y="${height / 2}"
              text-anchor="middle"
              font-size="18"
              fill="#172554">
              BACK BODICE
            </text>

          </g>

        </svg>
      `;
    }
    const scale = 40;
    const gap = 3;
    const margin = 2;

    const { quarterWidth, length } = result.calculated;

    const canvasWidth =
      (quarterWidth * 2 + gap + margin * 2) * scale;

    const canvasHeight =
      (length + margin * 2) * scale;

    const drawings = result.pieces.map((piece, index) => {

      const x = (margin + index * (quarterWidth + gap)) * scale;
      const y = margin * scale;

      const w = piece.width * scale;
      const h = piece.length * scale;

      const neckW = result.calculated.neckWidth * scale;
      const neckD = piece.neckline * scale;
      const shoulderX = result.calculated.shoulderX * scale;
      const shoulderY = result.calculated.shoulderY * scale;
      const arm = result.calculated.armholeDepth * scale;

      const path = `
        M 0 ${neckD}
        Q 0 0 ${neckW} 0
        L ${shoulderX} ${shoulderY}
        C ${shoulderX + 20} ${shoulderY + 25},
          ${w - 30} ${arm - 35},
          ${w} ${arm}
        L ${w} ${h}
        L 0 ${h}
        Z
      `;

      return `
        <g transform="translate(${x},${y})">

          <path
            d="${path}"
            fill="none"
            stroke="#172554"
            stroke-width="2"
          />

          <text
            x="${w / 2}"
            y="${h / 2}"
            text-anchor="middle"
            font-size="16"
            fill="#172554"
          >
            ${piece.name}
          </text>

          <text x="${w / 2}" y="${h + 22}"
            text-anchor="middle" font-size="13">
            Length: ${piece.length.toFixed(2)} inches
          </text>

          <text x="${w / 2}" y="${h + 40}"
            text-anchor="middle" font-size="13">
            Width: ${piece.width.toFixed(2)} inches
          </text>

        </g>
      `;
    }).join("");

    return `
      <svg xmlns="http://www.w3.org/2000/svg"
        width="${canvasWidth}"
        height="${canvasHeight}"
        viewBox="0 0 ${canvasWidth} ${canvasHeight}">

        <rect width="100%" height="100%" fill="white"/>

        <text x="20" y="25" font-size="18"
          font-weight="bold">
          SMART TAILOR AI - SHIRT PATTERN
        </text>

        ${drawings}

      </svg>
    `;
  }
};

window.ShirtPatternEngine = ShirtPatternEngine;
