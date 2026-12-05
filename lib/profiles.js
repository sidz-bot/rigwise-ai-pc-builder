// What each kind of use needs.
// min    = hard requirements
// target = the point past which more hardware stops helping this use
// weight = how much each area matters
export const profiles = {
  office: {
    label: 'Office & everyday work', budget: 600,
    min: { ramGb: 16, vramGb: 0, storageGb: 500 },
    target: { cpuMulti: 46, ramGb: 16, storageGb: 1000 },
    weight: { cpuMulti: 3, ramGb: 2, storageGb: 1 },
  },
  programming: {
    label: 'Programming & development', budget: 1100,
    min: { ramGb: 32, vramGb: 0, storageGb: 1000 },
    target: { cpuMulti: 82, ramGb: 64, storageGb: 2000 },
    weight: { cpuMulti: 4, ramGb: 3, storageGb: 1 },
  },
  gaming: {
    label: 'Gaming', budget: 1500,
    min: { ramGb: 16, vramGb: 8, storageGb: 1000 },
    target: { cpuGame: 100, gpuGame: 100, ramGb: 32, storageGb: 2000 },
    weight: { gpuGame: 6, cpuGame: 3, ramGb: 1.5, storageGb: 0.5 },
  },
  streaming: {
    label: 'Streaming & content creation', budget: 1700,
    min: { ramGb: 32, vramGb: 8, storageGb: 1000 },
    target: { cpuGame: 90, cpuMulti: 82, gpuGame: 76, ramGb: 32, storageGb: 2000 },
    weight: { gpuGame: 4, cpuGame: 2, cpuMulti: 2, ramGb: 1.5, storageGb: 1 },
  },
  video: {
    label: 'Video editing', budget: 1900,
    min: { ramGb: 32, vramGb: 8, storageGb: 2000 },
    target: { cpuMulti: 100, gpuGame: 76, vramGb: 16, ramGb: 64, storageGb: 4000 },
    weight: { cpuMulti: 4, gpuGame: 3, vramGb: 1.5, ramGb: 2, storageGb: 1.5 },
  },
  render: {
    label: '3D modelling & rendering', budget: 2400,
    min: { ramGb: 32, vramGb: 12, storageGb: 1000 },
    target: { cpuMulti: 100, gpuAi: 75, vramGb: 32, ramGb: 64, storageGb: 2000 },
    weight: { gpuAi: 5, cpuMulti: 3, vramGb: 2, ramGb: 2, storageGb: 0.5 },
  },
  ai: {
    label: 'AI / machine learning workstation', budget: 3000, cuda: true,
    min: { ramGb: 32, vramGb: 12, storageGb: 2000 },
    target: { cpuMulti: 82, gpuAi: 100, vramGb: 96, ramGb: 128, storageGb: 4000 },
    weight: { vramGb: 5, gpuAi: 4, ramGb: 2, cpuMulti: 1.5, storageGb: 1 },
  },
};

export const useCaseIds = Object.keys(profiles);
