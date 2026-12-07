import type { NoLoja } from "./arvore";

export type TextoCategoria = {
  /** <title>, até 60 caracteres (sem o nome da loja, que já entra no texto). */
  titulo: string;
  /** Meta descrição, até 155 caracteres. */
  descricao: string;
  /** 2–3 frases no topo da página. */
  intro?: string;
  /**
   * Perguntas frequentes no fim da página (e em FAQPage no schema). Resposta de
   * 40–60 palavras, que se sustenta sozinha, sem prometer o que só alguns produtos têm.
   */
  perguntas?: { pergunta: string; resposta: string }[];
};

// Textos SEO por categoria (Etapa 3). Categoria sem texto aqui usa o padrão abaixo.
export const TEXTOS: Record<string, TextoCategoria> = {
  "areia-para-gato": {
    titulo: "Areia para Gato: Mandioca e Biodegradável | AZ Pet Shop",
    descricao: "Areia para gato de mandioca, biodegradável e granulada, de 2 a 12 kg. Compare o preço por kg e receba em casa.",
    intro: "Areia para gato é compra de todo mês, então vale comparar o preço por kg. Aqui você encontra areia de mandioca para gato, opções biodegradáveis e granuladas em pacotes de 2 a 12 kg. Em cada produto mostramos o tamanho do pacote e quanto sai o quilo.",
    perguntas: [
      {
        pergunta: "Qual a diferença entre areia para gato fina e média?",
        resposta: "A diferença é o tamanho do grão. A areia fina tem grão pequeno e macio, que costuma agradar gatos de pata sensível e forma torrões menores. A média tem grão maior, gruda menos nas patas e espalha menos para fora da caixa. Se o seu gato já se acostumou com um tipo, mude aos poucos, misturando as duas.",
      },
      {
        pergunta: "Areia biodegradável ou areia mineral: qual escolher?",
        resposta: "A areia biodegradável é feita de material vegetal, como mandioca, milho ou madeira. É mais leve e se decompõe na natureza. A areia mineral (de argila) costuma custar menos por quilo e forma torrões firmes. As duas funcionam: a escolha depende do orçamento, do descarte que você prefere e do que o seu gato aceita.",
      },
      {
        pergunta: "Areia de mandioca pode jogar no vaso sanitário?",
        resposta: "Depende do fabricante. Algumas areias vegetais podem ir ao vaso em pequenas quantidades e outras não, porque podem entupir o encanamento. Siga sempre o que diz a embalagem. Na dúvida, descarte os torrões no lixo, em saco fechado. Areia mineral nunca deve ir ao vaso.",
      },
      {
        pergunta: "Quanto de areia colocar na caixa do gato?",
        resposta: "Uma camada de 5 a 7 cm de altura é suficiente para o gato cavar e cobrir. Tire os torrões e as fezes com a pá todo dia e complete a areia quando a camada baixar. Troque tudo e lave a caixa quando o cheiro voltar mesmo com a limpeza diária. Com mais de um gato, a areia acaba mais rápido.",
      },
      {
        pergunta: "Como comparar o preço da areia para gato?",
        resposta: "Compare pelo preço por quilo, não pelo preço do pacote. Pacotes maiores costumam sair mais baratos por kg, mas só compensam se o seu gato já aceita aquela areia. Em cada produto da AZ Pet Shop mostramos o tamanho do pacote e quanto sai o quilo, para facilitar a conta.",
      },
    ],
  },
  "coleiras": {
    titulo: "Coleira para Cachorro de Nylon e Neon | AZ Pet Shop",
    descricao: "Coleira para cachorro de nylon em vários tamanhos e cores, do PP ao G. Escolha pela medida do pescoço e receba em casa.",
    intro: "Coleira para cachorro do PP ao G, em cores fortes que aparecem de longe no passeio. Temos coleira de nylon para cachorro e enforcador de fita. Meça o pescoço do seu cão e escolha o tamanho com folga de dois dedos.",
  },
  "caixa-de-areia-e-pa": {
    titulo: "Caixa de Areia para Gato e Pá Higiênica | AZ Pet Shop",
    descricao: "Caixa de areia para gato, bandeja sanitária e pá para areia de gato. Banheiro para gato fácil de limpar, com entrega em casa.",
    intro: "Caixa de areia para gato e pá para areia de gato num lugar só. Temos bandeja aberta e caixa higiênica, o banheiro para gato que deixa a limpeza do dia a dia mais rápida.",
  },
  "arranhadores": {
    titulo: "Arranhador para Gato | AZ Pet Shop",
    descricao: "Arranhador para gato e arranhador de papelão para proteger os móveis e cuidar das unhas do seu gato.",
    intro: "O arranhador para gato ajuda a gastar energia e a manter as unhas saudáveis, longe do sofá. Em breve, arranhadores de papelão e de sisal aqui na loja.",
  },
  "tapete-higienico": {
    titulo: "Tapete Higiênico para Cachorro: 80x60 e Mais | AZ Pet Shop",
    descricao: "Tapete higiênico para cachorro em pacotes de 7 a 100 unidades, inclusive 80x60 e lavável. Compare o preço por tapete.",
    intro: "Tapete higiênico para cachorro em pacotes de 7 a 100 unidades: quanto maior o pacote, menor o preço por tapete. Tem tapete higiênico 80x60 para cães maiores e versão lavável. Em cada produto mostramos quanto sai cada unidade.",
    perguntas: [
      {
        pergunta: "Qual tamanho de tapete higiênico escolher para o meu cachorro?",
        resposta: "Os tamanhos de 55x60 cm e 60x60 cm servem para filhotes e cães de porte pequeno e médio. O 80x60 cm é melhor para cães maiores e para machos que levantam a pata, porque cobre mais chão. Na dúvida, escolha o maior: o cachorro acerta mais e o chão em volta fica seco.",
      },
      {
        pergunta: "Tapete higiênico descartável ou lavável?",
        resposta: "O descartável é mais prático: usou, jogou fora. O lavável custa mais na compra, mas pode ser lavado e usado de novo muitas vezes, o que reduz o lixo e o gasto ao longo dos meses. Muita gente usa o descartável no adestramento do filhote e passa para o lavável depois.",
      },
      {
        pergunta: "Como ensinar o cachorro a usar o tapete higiênico?",
        resposta: "Deixe o tapete sempre no mesmo lugar, longe da comida e da cama. Leve o cachorro até ele logo depois de comer, beber água e acordar. Quando ele acertar, elogie e dê um petisco na hora. Se errar, limpe sem brigar. Tapetes com atrativo canino ajudam o filhote a achar o lugar certo.",
      },
      {
        pergunta: "De quanto em quanto tempo trocar o tapete higiênico?",
        resposta: "Troque sempre que o tapete estiver molhado ou com fezes, para o cachorro não procurar outro lugar e o cheiro não se espalhar. Filhotes fazem xixi muitas vezes ao dia e gastam mais tapetes. Por isso, para uso diário, os pacotes grandes saem mais baratos por unidade.",
      },
    ],
  },
  "camas": {
    titulo: "Cama para Cachorro e Caminha Pet | AZ Pet Shop",
    descricao: "Cama para cachorro e gato, caminha pet, manta e tapete gelado. Vários tamanhos, com entrega em casa.",
    intro: "Cama para cachorro, caminha pet e cama para gato para o descanso do seu bicho. Temos jogos de cama em vários tamanhos, mantas e tapete gelado para os dias quentes. Escolha pelo tamanho do pet deitado, com folga para ele se esticar.",
  },
  "fraldas-e-calcinhas": {
    titulo: "Fralda para Cachorro e Calcinha Pet | AZ Pet Shop",
    descricao: "Fralda para cachorro, fralda pet e calcinha para cachorra no cio. Proteção para cães idosos, filhotes e fêmeas no cio.",
    intro: "Fralda para cachorro e calcinha para cachorra no cio ajudam com filhotes, cães idosos e fêmeas no período fértil. Em breve aqui na loja, com o preço por unidade em cada pacote.",
  },
  "comedouros-e-bebedouros": {
    titulo: "Comedouro e Bebedouro para Cachorro e Gato | AZ Pet Shop",
    descricao: "Comedouro para cachorro, comedouro para gato e bebedouro. Modelos elevados e ergonômicos para gato.",
    intro: "Comedouro para cachorro, comedouro para gato e bebedouro para cachorro em vários tamanhos. Tem pote ergonômico para gato e comedouro elevado. O comedouro lento, para quem come rápido demais, chega em breve.",
  },
  "brinquedos-para-cachorro": {
    titulo: "Brinquedo para Cachorro: Mordedor e Bolinha | AZ Pet Shop",
    descricao: "Brinquedo para cachorro: mordedor, bolinha, pelúcia e brinquedo recheável com petisco. Para filhotes e cães grandes.",
    intro: "Brinquedo para cachorro ajuda a gastar energia e a aliviar a ansiedade de quem fica sozinho. Temos mordedor para cachorro de borracha resistente, bolinha para cachorro de vários tamanhos, pelúcias e bolinhas para rechear com petisco.",
  },
  "tapete-lavavel": {
    titulo: "Tapete Higiênico Lavável para Cachorro | AZ Pet Shop",
    descricao: "Tapete higiênico lavável para cachorro nos tamanhos P, M e G. Tapete lavável pet que dura e reduz o gasto com descartável.",
    intro: "O tapete higiênico lavável é reutilizável: lava, seca e volta para o lugar, e o gasto com descartável cai. Nosso tapete higiênico pet lavável vem estampado nos tamanhos P, M e G.",
  },
  "peitorais": {
    titulo: "Peitoral para Cachorro com Guia | AZ Pet Shop",
    descricao: "Peitoral para cachorro com guia, do PP ao G. Conjuntos em nylon, neon e camuflado para passeios mais seguros.",
    intro: "O peitoral para cachorro distribui a força no peito e não aperta o pescoço, bom para quem puxa no passeio. Muitos já vêm com guia para cachorro no conjunto. O cinto de segurança para cachorro, para levar o pet no carro, chega em breve.",
  },
  "brinquedos-para-gato": {
    titulo: "Brinquedo para Gato: Varinha e Bolinha | AZ Pet Shop",
    descricao: "Brinquedo para gato: varinha com penas, bolinha para gato e brinquedos com ventosa para estimular o instinto de caça.",
    intro: "Brinquedo para gato estimula o instinto de caça e ajuda o gato que fica muito tempo sozinho. Temos varinha para gato com penas, bolinha para gato e brinquedos com ventosa para prender no chão ou na parede.",
  },
  "roupas": {
    titulo: "Roupa para Cachorro: Moletom e Inverno | AZ Pet Shop",
    descricao: "Roupa para cachorro de inverno, moletom para cachorro e capas para os dias frios. Escolha pelo comprimento do dorso.",
    intro: "Roupa para cachorro para os dias frios: moletom para cachorro e roupa para cachorro de inverno, para raças de pelo curto e pets idosos. Meça do pescoço até a base do rabo para acertar o tamanho.",
  },
  "colchonetes-e-mantas": {
    titulo: "Colchonete e Manta para Cachorro | AZ Pet Shop",
    descricao: "Colchonete para cachorro, manta para cachorro e tapete gelado para cachorro. Conforto no frio e alívio no calor.",
    intro: "Colchonete para cachorro e manta para cachorro deixam o canto do seu pet mais confortável no frio. No calor, o tapete gelado para cachorro ajuda a refrescar sem energia elétrica.",
  },
};

export function textoCategoria(no: NoLoja): TextoCategoria {
  return (
    TEXTOS[no.slug] ?? {
      titulo: `${no.nome} | AZ Pet Shop`,
      descricao: `${no.nome} para cães e gatos na AZ Pet Shop. Veja preços, escolha e receba em casa.`,
    }
  );
}
