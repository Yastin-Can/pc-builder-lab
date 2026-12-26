export interface ProjectMeta {
  appName: string;
  author: {
    name: string;
    portfolioUrl: string;
    portfolioLabel: string;
    githubUrl: string;
    githubLabel: string;
  };
  aiModel: {
    name: string;
    platform: string;
  };
}

export const PROJECT_META: ProjectMeta = {
  appName: 'Laboratorio de Hardware 3D',
  author: {
    name: 'Yastin Villarroel Cancino',
    portfolioUrl: 'https://yastin-can.github.io/',
    portfolioLabel: 'Portafolio',
    githubUrl: 'https://github.com/Yastin-Can',
    githubLabel: 'GitHub',
  },
  aiModel: {
    name: 'Gemini Neon',
    platform: 'Google Antigravity',
  },
};
