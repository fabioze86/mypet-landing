const base = { width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };

export const IconeCartao = () => (<svg {...base}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18M7 15h4" /></svg>);
export const IconeCaminhao = () => (<svg {...base}><path d="M3 6h11v10H3zM14 9h4l3 3v4h-7" /><circle cx="7" cy="17" r="2" /><circle cx="17" cy="17" r="2" /></svg>);
export const IconeAtendimento = () => (<svg {...base}><path d="M4 13v-1a8 8 0 0 1 16 0v1" /><rect x="3" y="13" width="4" height="6" rx="1" /><rect x="17" y="13" width="4" height="6" rx="1" /></svg>);
export const IconeCadeado = () => (<svg {...base}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>);
export const IconeBusca = () => (<svg {...base} width={20} height={20}><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>);
export const IconeMenu = () => (<svg {...base}><path d="M4 6h16M4 12h16M4 18h16" /></svg>);
export const IconeWhatsApp = () => (<svg {...base} width={20} height={20}><path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z" /><path d="M9 9c0 3 3 6 6 6" /></svg>);

export const ICONES_BENEFICIO = { cartao: IconeCartao, caminhao: IconeCaminhao, atendimento: IconeAtendimento, cadeado: IconeCadeado };
