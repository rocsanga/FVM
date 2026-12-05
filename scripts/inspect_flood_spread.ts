import { hydroFloodSpreadEngine, HYDRO_BLOCK_SIZE } from '../src/services/hydroFloodSpreadEngine';

async function main() {
  await hydroFloodSpreadEngine.ensureLoaded();
  const meta = hydroFloodSpreadEngine.getMeta()!;
  const { rows, cols } = meta.dimensions;
  const staticRGBA = hydroFloodSpreadEngine.getStaticTextureRGBA()!;

  const blockRows = Math.ceil(rows / HYDRO_BLOCK_SIZE);
  const blockCols = Math.ceil(cols / HYDRO_BLOCK_SIZE);

  const activeBlockFlag = new Uint8Array(blockRows * blockCols);

  for (let r = 0; r < rows; r++) {
    const br = (r / HYDRO_BLOCK_SIZE) | 0;
    const rowBase = r * cols;
    for (let c = 0; c < cols; c++) {
      const tag = staticRGBA[(rowBase + c) * 4 + 2];
      if (tag >= 128) {
        const bc = (c / HYDRO_BLOCK_SIZE) | 0;
        activeBlockFlag[br * blockCols + bc] = 1;
      }
    }
  }

  const dilatedBlockFlag = new Uint8Array(activeBlockFlag);
  for (let br = 0; br < blockRows; br++) {
    for (let bc = 0; bc < blockCols; bc++) {
      if (activeBlockFlag[br * blockCols + bc]) {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = br + dr;
            const nc = bc + dc;
            if (nr >= 0 && nr < blockRows && nc >= 0 && nc < blockCols) {
              dilatedBlockFlag[nr * blockCols + nc] = 1;
            }
          }
        }
      }
    }
  }

  let count = 0;
  for (let i = 0; i < dilatedBlockFlag.length; i++) {
    if (dilatedBlockFlag[i]) count++;
  }
  console.log(`Active blocks count: ${count} / ${dilatedBlockFlag.length}`);
  const SUBGRID = 12;
  const vertsPerBlock = (SUBGRID + 1) * (SUBGRID + 1);
  const indicesPerBlock = SUBGRID * SUBGRID * 6;
  const totalVerts = count * vertsPerBlock;
  const totalIndices = count * indicesPerBlock;
  console.log(`Total vertices: ${totalVerts}, Total indices: ${totalIndices}`);
  console.log(`Vertices bytes: ${(totalVerts * 4 * 4) / 1024 / 1024} MB, Indices bytes: ${(totalIndices * 4) / 1024 / 1024} MB`);
}

main().catch(console.error);
