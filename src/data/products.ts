export type ProductSaleType = 'peso' | 'unidade' | 'cesta';

export interface ApproxUnitEstimate {
  min: number;
  max: number;
  labelPlural: string;
  extraNote?: string;
}

export interface ProductItem {
  id: string;
  name: string;
  category: string;
  saleType: ProductSaleType;
  unit: string;
  price: string;
  priceCents: number;
  pricePerKgCents?: number;
  unitPriceCents?: number;
  incrementGrams?: number;
  weightGrams?: number;
  incrementStep: number;
  isBasket?: boolean;
  freeShipping?: boolean;
  descriptionItems?: string[];
  isWeighted?: boolean;
  approxUnitNote?: string;
  approxUnitEstimate?: ApproxUnitEstimate;
}

export interface ProductCategory {
  id: string;
  title: string;
  badge: string;
  isWeightedCategory?: boolean;
  items: ProductItem[];
}

function formatBrl(cents: number): string {
  return (cents / 100).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function formatGramsLabel(grams: number): string {
  if (grams >= 1000 && grams % 1000 === 0) {
    return `${grams / 1000}kg`;
  }
  return `${grams}g`;
}

function weightItem(
  id: string,
  name: string,
  category: string,
  incrementGrams: number,
  pricePerKgCents: number,
  approxUnitOrEstimate?: string | ApproxUnitEstimate
): ProductItem {
  const isEstimate =
    typeof approxUnitOrEstimate === 'object' && approxUnitOrEstimate !== null;
  const approxUnitNote = isEstimate
    ? `A cada ${formatGramsLabel(incrementGrams)}, aproximadamente ${approxUnitOrEstimate.min} a ${approxUnitOrEstimate.max} ${approxUnitOrEstimate.labelPlural}${approxUnitOrEstimate.extraNote ?? ''}.`
    : approxUnitOrEstimate;

  return {
    id,
    name,
    category,
    saleType: 'peso',
    unit: `${incrementGrams}g`,
    price: `${formatBrl(pricePerKgCents)}/kg`,
    priceCents: pricePerKgCents,
    pricePerKgCents,
    incrementGrams,
    incrementStep: 1,
    isWeighted: true,
    ...(approxUnitNote ? { approxUnitNote } : {}),
    ...(isEstimate ? { approxUnitEstimate: approxUnitOrEstimate } : {}),
  };
}

function unitItem(
  id: string,
  name: string,
  category: string,
  unit: string,
  unitPriceCents: number,
  weightGrams?: number,
  approxUnitNote?: string,
  approxUnitEstimate?: ApproxUnitEstimate
): ProductItem {
  return {
    id,
    name,
    category,
    saleType: 'unidade',
    unit,
    price: formatBrl(unitPriceCents),
    priceCents: unitPriceCents,
    unitPriceCents,
    weightGrams,
    incrementStep: 1,
    ...(approxUnitNote ? { approxUnitNote } : {}),
    ...(approxUnitEstimate ? { approxUnitEstimate } : {}),
  };
}

function basketItem(
  id: string,
  name: string,
  unitPriceCents: number,
  descriptionItems: string[]
): ProductItem {
  return {
    id,
    name,
    category: 'Cestas',
    saleType: 'cesta',
    unit: 'Unidade',
    price: formatBrl(unitPriceCents),
    priceCents: unitPriceCents,
    unitPriceCents,
    incrementStep: 1,
    isBasket: true,
    freeShipping: true,
    descriptionItems,
  };
}

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  {
    id: 'cestas',
    title: 'Cestas (Frete Grátis)',
    badge: 'Cestas',
    items: [
      basketItem('cestas-frutas', 'Cesta de Frutas', 8900, [
        'Banana — 1 dúzia',
        'Laranja — 1 kg',
        'Melão — 1 kg',
        'Manga — 1 kg (2 a 3 unidades)',
        'Mamão — 1 kg',
        'Maracujá — 500 g',
        'Maçã — 500 g',
        'Abacate — 1 unidade',
        'Uva verde sem semente — 500 g',
        'Abacaxi — 1 unidade',
        'Goiaba — 500 g',
      ]),
      basketItem('cestas-verduras-legumes', 'Cesta de Verduras e Legumes', 8900, [
        'Pepino — 500 g',
        'Batata inglesa — 1 kg',
        'Beterraba — 1 kg',
        'Cenoura — 1 kg',
        'Abóbora — 1 unidade',
        'Cheiro-verde — 1 unidade',
        'Alface crespa — 1 unidade',
        'Pimenta de cheiro — 10 unidades',
        'Pimentão — 3 unidades',
        'Batata-doce — 500 g',
        'Cebola — 1 kg',
        'Tomate — 1 kg',
      ]),
    ],
  },
  {
    id: 'frutas',
    title: 'Frutas',
    badge: 'Frutas',
    items: [
      weightItem('frutas-manga-tommy', 'Manga Tommy', 'Frutas', 500, 900, { min: 1, max: 2, labelPlural: 'unidades médias' }),
      unitItem('frutas-meia-melancia', '1/2 Melancia', 'Frutas', 'Unidade', 1200, undefined, 'Metade inteira de melancia (aprox. 3 a 4 kg).'),
      unitItem('frutas-melancia-inteira', 'Melancia inteira', 'Frutas', 'Unidade', 2300, undefined, '1 melancia inteira (aprox. 6 a 8 kg).'),
      weightItem('frutas-tangerina', 'Tangerina', 'Frutas', 500, 1200, { min: 2, max: 3, labelPlural: 'unidades médias' }),
      unitItem('frutas-abacaxi', 'Abacaxi', 'Frutas', 'Unidade', 1000, undefined, '1 unidade inteira (aprox. 1,2 a 1,6 kg).'),
      unitItem('frutas-banana-prata-duzia', 'Banana Prata (dúzia)', 'Frutas', 'Unidade', 1200, undefined, 'Dúzia com 12 unidades (a cada 500g, aproximadamente 3 a 4 unidades, dependendo do tamanho).'),
      unitItem('frutas-banana-prata-meia-duzia', 'Banana Prata (1/2 dúzia)', 'Frutas', 'Unidade', 600, undefined, 'Meia dúzia com 6 unidades (a cada 500g, aproximadamente 3 a 4 unidades, dependendo do tamanho).'),
      weightItem('frutas-abacate', 'Abacate', 'Frutas', 500, 999, { min: 2, max: 3, labelPlural: 'unidades médias' }),
      weightItem('frutas-maca', 'Maçã', 'Frutas', 500, 1500, { min: 3, max: 4, labelPlural: 'unidades médias' }),
      weightItem('frutas-uva-roxa-sem-semente', 'Uva Roxa sem semente', 'Frutas', 500, 1500, { min: 45, max: 60, labelPlural: 'bagos', extraNote: ' (cerca de 1 a 2 cachos médios)' }),
      weightItem('frutas-uva-verde-com-semente', 'Uva verde com semente', 'Frutas', 500, 1500, { min: 45, max: 60, labelPlural: 'bagos', extraNote: ' (cerca de 1 a 2 cachos médios)' }),
      unitItem('frutas-coco-seco', 'Coco seco', 'Frutas', 'Unidade', 900, undefined, '1 unidade inteira (aprox. 500g a 700g).'),
      weightItem('frutas-uva-verde-sem-semente', 'Uva verde sem semente', 'Frutas', 500, 2000, { min: 45, max: 60, labelPlural: 'bagos', extraNote: ' (cerca de 1 a 2 cachos médios)' }),
      weightItem('frutas-uva-roxa-com-semente', 'Uva roxa com semente', 'Frutas', 500, 1500, { min: 45, max: 60, labelPlural: 'bagos', extraNote: ' (cerca de 1 a 2 cachos médios)' }),
      weightItem('frutas-maracuja', 'Maracujá', 'Frutas', 500, 1500, { min: 2, max: 3, labelPlural: 'unidades médias' }),
      weightItem('frutas-pera-portuguesa', 'Pera portuguesa', 'Frutas', 500, 2890, { min: 2, max: 3, labelPlural: 'unidades médias' }),
      weightItem('frutas-kiwi', 'Kiwi', 'Frutas', 500, 4200, { min: 4, max: 5, labelPlural: 'unidades' }),
      weightItem('frutas-ameixa-kg', 'Ameixa', 'Frutas', 500, 3800, { min: 5, max: 6, labelPlural: 'unidades' }),
      weightItem('frutas-maca-verde', 'Maçã verde', 'Frutas', 500, 2300, { min: 3, max: 4, labelPlural: 'unidades médias' }),
      weightItem('frutas-pera-danju', 'Pera danju', 'Frutas', 500, 2890, { min: 2, max: 3, labelPlural: 'unidades médias' }),
      unitItem('frutas-caju', 'Caju', 'Frutas', 'Bandeja', 1200, undefined, 'Bandeja com aproximadamente 5 a 8 unidades.', { min: 5, max: 8, labelPlural: 'unidades' }),
      unitItem('frutas-acerola', 'Acerola', 'Frutas', 'Pacote', 990, undefined, 'Pacote com aproximadamente 35 a 50 unidades pequenas.', { min: 35, max: 50, labelPlural: 'unidades pequenas' }),
      unitItem('frutas-morango', 'Morango', 'Frutas', 'Cartela', 1500, undefined, 'Cartela com aproximadamente 12 a 18 unidades.', { min: 12, max: 18, labelPlural: 'unidades' }),
      unitItem('frutas-mirtilo', 'Mirtilo', 'Frutas', 'Unidade', 1800, undefined, 'Embalagem com aproximadamente 50 a 70 unidades pequenas.', { min: 50, max: 70, labelPlural: 'unidades pequenas' }),
      unitItem('frutas-framboesa', 'Framboesa', 'Frutas', 'Unidade', 1800, undefined, 'Embalagem com aproximadamente 25 a 35 unidades pequenas.', { min: 25, max: 35, labelPlural: 'unidades pequenas' }),
      unitItem('frutas-amora', 'Amora', 'Frutas', 'Bandeja', 1800, undefined, 'Bandeja com aproximadamente 20 a 30 unidades pequenas.', { min: 20, max: 30, labelPlural: 'unidades pequenas' }),
      weightItem('frutas-laranja-pera', 'Laranja pera', 'Frutas', 500, 500, { min: 2, max: 3, labelPlural: 'unidades médias' }),
      weightItem('frutas-limao', 'Limão', 'Frutas', 500, 1500, { min: 4, max: 5, labelPlural: 'unidades' }),
      weightItem('frutas-laranja-bahia', 'Laranja Bahia', 'Frutas', 500, 2500, { min: 2, max: 3, labelPlural: 'unidades médias' }),
      weightItem('frutas-limao-siciliano', 'Limão siciliano', 'Frutas', 500, 2799, { min: 3, max: 4, labelPlural: 'unidades médias' }),
      unitItem('frutas-melao-comum', 'Melão comum', 'Frutas', 'Unidade', 800, undefined, '1 unidade inteira (aprox. 1,2 a 1,8 kg).'),
      unitItem('frutas-melao-rei', 'Melão rei', 'Frutas', 'Unidade', 2500, undefined, '1 unidade inteira (aprox. 2 a 2,5 kg).'),
      weightItem('frutas-tanja-pocan', 'Tangerina pocan', 'Frutas', 500, 1200, { min: 2, max: 3, labelPlural: 'unidades médias' }),
      weightItem('frutas-manga-rosa', 'Manga rosa', 'Frutas', 500, 900, { min: 1, max: 2, labelPlural: 'unidades médias' }),
      weightItem('frutas-manga-palmer', 'Manga Palmer', 'Frutas', 500, 900, { min: 1, max: 2, labelPlural: 'unidades médias' }),
      unitItem('frutas-coco-verde', 'Coco verde', 'Frutas', 'Unidade', 400, undefined, '1 unidade inteira para água.'),
      weightItem('frutas-manga-espadinha', 'Manga espadinha', 'Frutas', 500, 900, { min: 2, max: 3, labelPlural: 'unidades' }),
      unitItem('frutas-banana-maca-duzia', 'Banana maçã (dúzia)', 'Frutas', 'Unidade', 1200, undefined, 'Dúzia com 12 unidades (a cada 500g, aproximadamente 4 a 5 unidades, dependendo do tamanho).'),
      unitItem('frutas-banana-maca-meia-duzia', 'Banana maçã (1/2 dúzia)', 'Frutas', 'Unidade', 600, undefined, 'Meia dúzia com 6 unidades (a cada 500g, aproximadamente 4 a 5 unidades, dependendo do tamanho).'),
      weightItem('frutas-laranja-lima', 'Laranja lima', 'Frutas', 500, 1800, { min: 2, max: 3, labelPlural: 'unidades médias' }),
      weightItem('frutas-limao-doce', 'Limão doce', 'Frutas', 500, 2000, { min: 4, max: 5, labelPlural: 'unidades' }),
      weightItem('frutas-tanja-sem-semente', 'Tangerina sem semente', 'Frutas', 500, 2799, { min: 3, max: 4, labelPlural: 'unidades médias' }),
      unitItem('frutas-ameixa-pote', 'Ameixa', 'Frutas', 'Pote', 1290, undefined, 'Pote fechado com aproximadamente 5 a 7 unidades.', { min: 5, max: 7, labelPlural: 'unidades' }),
      unitItem('frutas-laranja-saco-grande', 'Laranja saco grande 20kg', 'Frutas', 'Unidade', 6000, 20000, 'Saco de 20kg com aproximadamente 90 a 110 unidades.', { min: 90, max: 110, labelPlural: 'unidades' }),
      unitItem('frutas-laranja-saco-pequeno', 'Laranja saco pequeno 3kg', 'Frutas', 'Unidade', 1200, 3000, 'Saco de 3kg com aproximadamente 14 a 18 unidades.', { min: 14, max: 18, labelPlural: 'unidades' }),
      weightItem('frutas-roma', 'Romã', 'Frutas', 500, 2990, { min: 1, max: 2, labelPlural: 'unidades médias' }),
      unitItem('frutas-mamao-papaia', 'Mamão papaia', 'Frutas', 'Unidade', 800, undefined, '1 unidade inteira (aprox. 400g a 600g).'),
      unitItem('frutas-mamao-formoso', 'Mamão formoso', 'Frutas', 'Unidade', 600, undefined, '1 unidade inteira (aprox. 1 a 1,5 kg).'),
      weightItem('frutas-goiaba', 'Goiaba', 'Frutas', 500, 800, { min: 2, max: 3, labelPlural: 'unidades médias' }),
      weightItem('frutas-pitaya', 'Pitaya', 'Frutas', 500, 3800, { min: 1, max: 2, labelPlural: 'unidades', extraNote: ', dependendo do tamanho' }),
      unitItem('frutas-melancia-baby', 'Melancia baby', 'Frutas', 'Unidade', 800, undefined, '1 unidade inteira (aprox. 1,5 a 2,5 kg).'),
      unitItem('frutas-banana-da-terra-duzia', 'Banana da terra (dúzia)', 'Frutas', 'Unidade', 1500, undefined, 'Dúzia com 12 unidades (a cada 500g, aproximadamente 2 a 3 unidades, dependendo do tamanho).'),
      unitItem('frutas-banana-da-terra-meia-duzia', 'Banana da terra (1/2 dúzia)', 'Frutas', 'Unidade', 700, undefined, 'Meia dúzia com 6 unidades (a cada 500g, aproximadamente 2 a 3 unidades, dependendo do tamanho).'),
      unitItem('frutas-banana-casca-grossa-duzia', 'Banana casca grossa (dúzia)', 'Frutas', 'Unidade', 1000, undefined, 'Dúzia com 12 unidades (a cada 500g, aproximadamente 3 a 4 unidades, dependendo do tamanho).'),
    ],
  },
  {
    id: 'verduras-legumes',
    title: 'Verduras e Legumes',
    badge: 'Verduras',
    items: [
      weightItem('verduras-tomate-longa-vida', 'Tomate longa vida', 'Verduras e Legumes', 500, 1490, { min: 3, max: 4, labelPlural: 'unidades médias' }),
      weightItem('verduras-tomate-caja', 'Tomate cajá', 'Verduras e Legumes', 500, 1490, { min: 4, max: 6, labelPlural: 'unidades médias' }),
      unitItem('verduras-tomate-cereja-bandeja', 'Tomate cereja', 'Verduras e Legumes', 'Bandeja 300g', 990, 300, 'Bandeja de 300g com aproximadamente 20 a 30 unidades pequenas.', { min: 20, max: 30, labelPlural: 'unidades pequenas' }),
      unitItem('verduras-tomate-cereja-pote', 'Tomate cereja pote', 'Verduras e Legumes', 'Unidade', 990, undefined, 'Pote com aproximadamente 20 a 30 unidades pequenas.', { min: 20, max: 30, labelPlural: 'unidades pequenas' }),
      weightItem('verduras-cebola-branca', 'Cebola branca', 'Verduras e Legumes', 500, 990, { min: 3, max: 4, labelPlural: 'unidades médias' }),
      weightItem('verduras-cebola-roxa', 'Cebola roxa', 'Verduras e Legumes', 500, 1190, { min: 3, max: 4, labelPlural: 'unidades médias' }),
      weightItem('verduras-cebola-medicinal', 'Cebola medicinal', 'Verduras e Legumes', 500, 3290, { min: 3, max: 5, labelPlural: 'unidades' }),
      weightItem('verduras-pepino', 'Pepino', 'Verduras e Legumes', 500, 600, { min: 1, max: 2, labelPlural: 'unidades médias' }),
      weightItem('verduras-chuchu', 'Chuchu', 'Verduras e Legumes', 500, 800, { min: 2, max: 3, labelPlural: 'unidades médias' }),
      weightItem('verduras-cenoura', 'Cenoura', 'Verduras e Legumes', 500, 1100, { min: 2, max: 3, labelPlural: 'unidades médias' }),
      weightItem('verduras-beterraba', 'Beterraba', 'Verduras e Legumes', 500, 1100, { min: 2, max: 3, labelPlural: 'unidades médias' }),
      weightItem('verduras-batata-inglesa', 'Batata inglesa', 'Verduras e Legumes', 500, 1200, { min: 3, max: 4, labelPlural: 'unidades médias' }),
      weightItem('verduras-jerimum', 'Jerimum', 'Verduras e Legumes', 500, 990, { min: 1, max: 2, labelPlural: 'pedaços médios' }),
      unitItem('verduras-abobora', 'Abóbora', 'Verduras e Legumes', 'Taiada 500g', 690, 500, 'Fatia de 500g (aproximadamente 1 fatia média).'),
      weightItem('verduras-abobrinha', 'Abobrinha', 'Verduras e Legumes', 500, 600, { min: 2, max: 3, labelPlural: 'unidades médias' }),
      weightItem('verduras-berinjela', 'Berinjela', 'Verduras e Legumes', 500, 600, { min: 2, max: 3, labelPlural: 'unidades médias' }),
      unitItem('verduras-maxixe', 'Maxixe', 'Verduras e Legumes', 'Pacote com 5 unidades', 300, undefined, 'Pacote fechado com 5 unidades pequenas.'),
      unitItem('verduras-quiabo', 'Quiabo', 'Verduras e Legumes', 'Pacote com 5 unidades', 200, undefined, 'Pacote fechado com 5 unidades.'),
      unitItem('verduras-brocolis', 'Brócolis', 'Verduras e Legumes', 'Unidade', 1000, undefined, '1 unidade inteira (aprox. 300g a 450g).'),
      unitItem('verduras-couve-flor', 'Couve-flor', 'Verduras e Legumes', 'Unidade', 1000, undefined, '1 unidade inteira (aprox. 450g a 700g).'),
      weightItem('verduras-vagem', 'Vagem', 'Verduras e Legumes', 500, 1800, { min: 40, max: 50, labelPlural: 'unidades (vagens)' }),
      weightItem('verduras-gengibre', 'Gengibre', 'Verduras e Legumes', 500, 3500, { min: 2, max: 3, labelPlural: 'raízes médias' }),
      weightItem('verduras-batata-doce', 'Batata-doce', 'Verduras e Legumes', 500, 590, { min: 1, max: 2, labelPlural: 'unidades médias' }),
      unitItem('verduras-macaxeira-descascada', 'Macaxeira descascada', 'Verduras e Legumes', 'Pacote 500g', 800, 500, 'Pacote de 500g com aproximadamente 2 a 4 pedaços médios.', { min: 2, max: 4, labelPlural: 'pedaços médios' }),
      weightItem('verduras-macaxeira', 'Macaxeira', 'Verduras e Legumes', 500, 1000, { min: 1, max: 2, labelPlural: 'raízes médias' }),
      weightItem('verduras-jilo', 'Jiló', 'Verduras e Legumes', 500, 1800, { min: 12, max: 15, labelPlural: 'unidades' }),
      weightItem('verduras-inhame', 'Inhame', 'Verduras e Legumes', 500, 1800, { min: 1, max: 2, labelPlural: 'unidades médias' }),
      unitItem('verduras-pimentao-amarelo', 'Pimentão amarelo', 'Verduras e Legumes', 'Unidade', 160, undefined, '1 unidade inteira (aprox. 150g a 200g).'),
      unitItem('verduras-pimentao-vermelho', 'Pimentão vermelho', 'Verduras e Legumes', 'Unidade', 160, undefined, '1 unidade inteira (aprox. 150g a 200g).'),
      unitItem('verduras-pimentao-verde', 'Pimentão verde', 'Verduras e Legumes', 'Unidade', 160, undefined, '1 unidade inteira (aprox. 150g a 200g).'),
    ],
  },
  {
    id: 'hortalicas',
    title: 'Hortaliças',
    badge: 'Hortaliças',
    items: [
      unitItem('hortalicas-cheiro-verde', 'Cheiro-verde', 'Hortaliças', 'Unidade', 400, undefined, '1 maço inteiro.'),
      unitItem('hortalicas-alface-crespa', 'Alface crespa', 'Hortaliças', 'Unidade', 500, undefined, '1 pé inteiro (aprox. 200g a 350g).'),
      unitItem('hortalicas-alface-americana', 'Alface americana', 'Hortaliças', 'Unidade', 500, undefined, '1 pé inteiro (aprox. 250g a 400g).'),
      unitItem('hortalicas-alface-roxa', 'Alface roxa', 'Hortaliças', 'Unidade', 500, undefined, '1 pé inteiro (aprox. 200g a 350g).'),
      unitItem('hortalicas-alface-hidro-crespa', 'Alface hidropônica crespa', 'Hortaliças', 'Unidade', 700, undefined, '1 pé inteiro (aprox. 200g a 350g).'),
      unitItem('hortalicas-alface-hidro-americana', 'Alface hidropônica americana', 'Hortaliças', 'Unidade', 500, undefined, '1 pé inteiro (aprox. 250g a 400g).'),
      unitItem('hortalicas-alface-hidro-roxa', 'Alface hidropônica roxa', 'Hortaliças', 'Unidade', 700, undefined, '1 pé inteiro (aprox. 200g a 350g).'),
      unitItem('hortalicas-couve-folha', 'Couve folha', 'Hortaliças', 'Unidade', 500, undefined, '1 maço inteiro (aprox. 8 a 12 folhas).'),
      unitItem('hortalicas-espinafre', 'Espinafre', 'Hortaliças', 'Unidade', 500, undefined, '1 maço inteiro (aprox. 200g a 300g).'),
      unitItem('hortalicas-salsinha', 'Salsinha', 'Hortaliças', 'Unidade', 500, undefined, '1 maço inteiro.'),
      unitItem('hortalicas-manjericao', 'Manjericão', 'Hortaliças', 'Unidade', 500, undefined, '1 maço inteiro.'),
      unitItem('hortalicas-rucula', 'Rúcula', 'Hortaliças', 'Unidade', 500, undefined, '1 maço inteiro (aprox. 150g a 250g).'),
      unitItem('hortalicas-hortela', 'Hortelã', 'Hortaliças', 'Unidade', 500, undefined, '1 maço inteiro.'),
      unitItem('hortalicas-acelga', 'Acelga', 'Hortaliças', 'Unidade', 1000, undefined, '1 pé inteiro (aprox. 500g a 800g).'),
      unitItem('hortalicas-repolho-verde', 'Repolho verde (1/2 unidade)', 'Hortaliças', 'Unidade', 400, undefined, '1/2 unidade inteira (aprox. 400g a 600g).'),
      unitItem('hortalicas-repolho-roxo', 'Repolho roxo (1/2 unidade)', 'Hortaliças', 'Unidade', 600, undefined, '1/2 unidade inteira (aprox. 400g a 600g).'),
      unitItem('hortalicas-alho-poro', 'Alho-poró', 'Hortaliças', 'Unidade', 600, undefined, '1 unidade inteira (talo).'),
      unitItem('hortalicas-alecrim', 'Alecrim', 'Hortaliças', 'Unidade', 600, undefined, '1 maço inteiro.'),
    ],
  },
  {
    id: 'carnes',
    title: 'Carnes',
    badge: 'Carnes',
    items: [
      weightItem('carnes-frango', 'Frango', 'Carnes', 500, 1600, 'A cada 500g, aprox. 2 a 3 pedaços médios de Frango'),
      weightItem('carnes-maria-isabel', 'Maria Isabel', 'Carnes', 500, 4499, 'A cada 500g, aprox. 1 porção média de Maria Isabel'),
      weightItem('carnes-carne-de-sol', 'Carne de sol', 'Carnes', 500, 6990, 'A cada 500g, aprox. 3 a 4 bifes (ou 1 manta pequena)'),
      weightItem('carnes-bisteca', 'Bisteca', 'Carnes', 500, 2990, 'A cada 500g, aprox. 2 a 3 unidades de Bisteca'),
      unitItem('carnes-galinha-pe-seco', 'Galinha pé seco', 'Carnes', 'Unidade', 2800),
      weightItem('carnes-leitao', 'Leitão', 'Carnes', 500, 3790, 'A cada 500g, aprox. 2 a 3 pedaços de Leitão'),
      weightItem('carnes-toscana-suina', 'Toscana suína', 'Carnes', 500, 3990, 'A cada 500g, aprox. 5 a 6 gomos de Toscana suína'),
      weightItem('carnes-calabresa-grossa', 'Calabresa grossa', 'Carnes', 500, 3990, 'A cada 500g, aprox. 2 unidades de Calabresa grossa'),
      weightItem('carnes-calabresa-fina', 'Calabresa fina', 'Carnes', 500, 3990, 'A cada 500g, aprox. 4 a 5 unidades de Calabresa fina'),
      weightItem('carnes-costelinha-suina', 'Costelinha suína', 'Carnes', 500, 3490, 'A cada 500g, aprox. 3 a 4 ripas de Costelinha suína'),
      weightItem('carnes-carneiro', 'Carneiro', 'Carnes', 500, 4490, 'A cada 500g, aprox. 2 a 3 pedaços de Carneiro'),
      weightItem('carnes-figado', 'Fígado', 'Carnes', 500, 2990, 'A cada 500g, aprox. 3 a 4 bifes de Fígado'),
      weightItem('carnes-costela-bovina', 'Costela bovina', 'Carnes', 500, 3450, 'A cada 500g, aprox. 2 a 3 pedaços de Costela bovina'),
      weightItem('carnes-contrafile', 'Contrafilé', 'Carnes', 500, 5990, 'A cada 500g, aprox. 3 a 4 bifes médios de Contrafilé'),
      weightItem('carnes-alcatra', 'Alcatra', 'Carnes', 500, 5990, 'A cada 500g, aprox. 3 a 4 bifes médios de Alcatra'),
      weightItem('carnes-patinho', 'Patinho', 'Carnes', 500, 5790, 'A cada 500g, aprox. 3 a 4 bifes médios de Patinho'),
      weightItem('carnes-coxao-mole', 'Coxão mole', 'Carnes', 500, 5890, 'A cada 500g, aprox. 3 a 4 bifes médios de Coxão mole'),
      weightItem('carnes-coxao-duro', 'Coxão duro', 'Carnes', 500, 5490, 'A cada 500g, aprox. 1 peça pequena (ou 3 a 4 bifes)'),
      weightItem('carnes-file-mignon', 'Filé mignon bovino', 'Carnes', 500, 6999, 'A cada 500g, aprox. 3 a 4 medalhões de Filé mignon'),
      weightItem('carnes-bacon', 'Bacon', 'Carnes', 500, 5490, 'A cada 500g, aprox. 1 peça pequena de Bacon'),
      weightItem('carnes-coracao', 'Coração', 'Carnes', 500, 2490, 'A cada 500g, aprox. 1 porção média de Coração'),
      weightItem('carnes-picanha', 'Picanha', 'Carnes', 500, 8490, 'A cada 500g, aprox. 1/2 peça pequena ou 3 bifes grossos'),
      unitItem('carnes-mao-de-vaca', 'Mão de vaca (peça)', 'Carnes', 'Unidade', 1799),
      weightItem('carnes-osso-buco', 'Osso buco', 'Carnes', 500, 3090, 'A cada 500g, aprox. 1 a 2 rodelas de Osso buco'),
      weightItem('carnes-pernil-suino', 'Pernil suíno', 'Carnes', 500, 2849, 'A cada 500g, aprox. 1 peça pequena (ou 2 a 3 fatias)'),
      weightItem('carnes-carne-moida', 'Carne moída', 'Carnes', 500, 4200, 'A cada 500g, aprox. 1 porção (rende 3 a 4 pratos)'),
      weightItem('carnes-lagarto', 'Lagarto', 'Carnes', 500, 4999, 'A cada 500g, aprox. 1 peça pequena (ou 1/2 peça) de Lagarto'),
      weightItem('carnes-cupim', 'Cupim', 'Carnes', 500, 4000, 'A cada 500g, aprox. 1 pedaço médio de Cupim'),
      weightItem('carnes-rabada', 'Rabada', 'Carnes', 500, 4850, 'A cada 500g, aprox. 2 a 3 pedaços de Rabada'),
    ],
  },
  {
    id: 'peixes',
    title: 'Peixes',
    badge: 'Peixes',
    items: [
      weightItem('peixes-tambaqui', 'Peixe tambaqui', 'Peixes', 500, 2400, 'A cada 500g, aprox. 1 a 2 postas de Tambaqui'),
      weightItem('peixes-tilapia', 'Peixe tilápia', 'Peixes', 500, 2900, 'A cada 500g, aprox. 1 unidade pequena ou 2 postas de Tilápia'),
      weightItem('peixes-branquinho', 'Peixe branquinho', 'Peixes', 500, 2400, 'A cada 500g, aprox. 2 a 3 unidades de Peixe branquinho'),
    ],
  },
  {
    id: 'frios-frutos-mar',
    title: 'Frios e Frutos do Mar',
    badge: 'Frios',
    items: [
      unitItem('frios-file-tilapia-natural', 'Filé de tilápia natural 1kg', 'Frios e Frutos do Mar', 'Embalagem 1kg', 4990, 1000),
      unitItem('frios-file-peito-frango', 'Filé de peito de frango 1kg', 'Frios e Frutos do Mar', 'Embalagem 1kg', 2600, 1000),
      unitItem('frios-peito-frango', 'Peito de frango 1kg', 'Frios e Frutos do Mar', 'Embalagem 1kg', 2300, 1000),
    ],
  },
  {
    id: 'polpas',
    title: 'Polpas (500g)',
    badge: 'Polpas 500g',
    items: [
      unitItem('polpas-abacaxi', 'Polpa abacaxi', 'Polpas (500g)', '500g', 800, 500),
      unitItem('polpas-abacaxi-hortela', 'Polpa abacaxi com hortelã', 'Polpas (500g)', '500g', 800, 500),
      unitItem('polpas-acai', 'Polpa açaí', 'Polpas (500g)', '500g', 1150, 500),
      unitItem('polpas-acerola', 'Polpa acerola', 'Polpas (500g)', '500g', 750, 500),
      unitItem('polpas-ameixa', 'Polpa ameixa', 'Polpas (500g)', '500g', 1100, 500),
      unitItem('polpas-bacuri', 'Polpa bacuri', 'Polpas (500g)', '500g', 1400, 500),
      unitItem('polpas-caja', 'Polpa cajá', 'Polpas (500g)', '500g', 950, 500),
      unitItem('polpas-caju', 'Polpa caju', 'Polpas (500g)', '500g', 750, 500),
      unitItem('polpas-cupuacu', 'Polpa cupuaçu', 'Polpas (500g)', '500g', 850, 500),
      unitItem('polpas-goiaba', 'Polpa goiaba', 'Polpas (500g)', '500g', 750, 500),
      unitItem('polpas-graviola', 'Polpa graviola', 'Polpas (500g)', '500g', 900, 500),
      unitItem('polpas-mamao', 'Polpa mamão', 'Polpas (500g)', '500g', 650, 500),
      unitItem('polpas-manga', 'Polpa manga', 'Polpas (500g)', '500g', 750, 500),
      unitItem('polpas-maracuja', 'Polpa maracujá', 'Polpas (500g)', '500g', 1700, 500),
      unitItem('polpas-melao', 'Polpa melão', 'Polpas (500g)', '500g', 650, 500),
      unitItem('polpas-morango', 'Polpa morango', 'Polpas (500g)', '500g', 1400, 500),
      unitItem('polpas-tamarindo', 'Polpa tamarindo', 'Polpas (500g)', '500g', 750, 500),
      unitItem('polpas-uva', 'Polpa uva', 'Polpas (500g)', '500g', 950, 500),
      unitItem('polpas-umbu', 'Polpa umbu', 'Polpas (500g)', '500g', 750, 500),
    ],
  },
  {
    id: 'polpas-naturais',
    title: 'Polpas Naturais',
    badge: 'Polpas Naturais',
    items: [
      unitItem('polpas-nat-maracuja-1l', 'Polpa de maracujá natural', 'Polpas Naturais', '1 litro', 3000),
      unitItem('polpas-nat-maracuja-500ml', 'Polpa de maracujá natural', 'Polpas Naturais', '500ml', 1500),
      unitItem('polpas-nat-agua-coco-500ml', 'Água de coco natural', 'Polpas Naturais', '500ml', 990),
      unitItem('polpas-nat-agua-coco-1l', 'Água de coco natural', 'Polpas Naturais', '1 litro', 1400),
      weightItem('polpas-nat-caja', 'Polpa de cajá natural', 'Polpas Naturais', 500, 3500, 'A cada 500g, aprox. 1 embalagem de 500g'),
    ],
  },
  {
    id: 'temperos',
    title: 'Temperos e Especiarias',
    badge: 'Temperos',
    items: [
      unitItem('temperos-cabeca-alho', 'Cabeça de alho', 'Temperos e Especiarias', 'Unidade', 290),
      unitItem('temperos-pimenta-cheiro-5', 'Pacote com 5 pimentas de cheiro', 'Temperos e Especiarias', 'Pacote', 200),
      unitItem('temperos-pimentao-amarelo-4', 'Pacote com 4 pimentões amarelos', 'Temperos e Especiarias', 'Pacote', 640),
      unitItem('temperos-pimentao-vermelho-4', 'Pacote com 4 pimentões vermelhos', 'Temperos e Especiarias', 'Pacote', 640),
      unitItem('temperos-pimentao-verde-4', 'Pacote com 4 pimentões verdes', 'Temperos e Especiarias', 'Pacote', 600),
      unitItem('temperos-pimenta-dedo-moca-5', 'Pacote com 5 pimentas dedo-de-moça', 'Temperos e Especiarias', 'Pacote', 300),
      unitItem('temperos-pimenta-moida', 'Pimenta moída 50g', 'Temperos e Especiarias', '50g', 550, 50),
      unitItem('temperos-pimenta-grao-20g', 'Pimenta em grão 20g', 'Temperos e Especiarias', '20g', 425, 20),
      unitItem('temperos-pimenta-calabresa', 'Pimenta calabresa 20g', 'Temperos e Especiarias', '20g', 400, 20),
      unitItem('temperos-acafrao', 'Açafrão 30g', 'Temperos e Especiarias', '30g', 350, 30),
      unitItem('temperos-paprica-doce', 'Páprica doce 50g', 'Temperos e Especiarias', '50g', 550, 50),
      unitItem('temperos-paprica-picante', 'Páprica picante 50g', 'Temperos e Especiarias', '50g', 550, 50),
      unitItem('temperos-ana-maria', 'Tempero Ana Maria 20g', 'Temperos e Especiarias', '20g', 350, 20),
      unitItem('temperos-edu', 'Tempero do Edu 20g', 'Temperos e Especiarias', '20g', 400, 20),
      unitItem('temperos-cominho-po', 'Cominho em pó 30g', 'Temperos e Especiarias', '30g', 450, 30),
      unitItem('temperos-cominho-grao', 'Cominho em grão 30g', 'Temperos e Especiarias', '30g', 510, 30),
      unitItem('temperos-folha-louro', 'Folha de louro 10g', 'Temperos e Especiarias', '10g', 375, 10),
      unitItem('temperos-completo', 'Tempero completo 50g', 'Temperos e Especiarias', '50g', 400, 50),
      unitItem('temperos-cravo-india', 'Cravo-da-Índia 15g', 'Temperos e Especiarias', '15g', 500, 15),
      unitItem('temperos-amaciante-carne', 'Amaciante de carne 20g', 'Temperos e Especiarias', '20g', 360, 20),
      unitItem('temperos-alecrim', 'Alecrim 15g', 'Temperos e Especiarias', '15g', 350, 15),
      unitItem('temperos-canela-casca', 'Canela em casca 20g', 'Temperos e Especiarias', '20g', 600, 20),
      unitItem('temperos-folha-sene', 'Folha de sene 10g', 'Temperos e Especiarias', '10g', 350, 10),
      unitItem('temperos-gengibre-po', 'Gengibre em pó 30g', 'Temperos e Especiarias', '30g', 450, 30),
      unitItem('temperos-chia', 'Semente de chia 100g', 'Temperos e Especiarias', '100g', 900, 100),
      unitItem('temperos-hibisco', 'Hibisco 50g', 'Temperos e Especiarias', '50g', 700, 50),
      unitItem('temperos-canela-po', 'Canela em pó 20g', 'Temperos e Especiarias', '20g', 350, 20),
      unitItem('temperos-camomila-flor', 'Camomila flor 10g', 'Temperos e Especiarias', '10g', 350, 10),
      unitItem('temperos-noz-moscada', 'Noz-moscada 2 unidades', 'Temperos e Especiarias', '2 unidades', 500),
      unitItem('temperos-bicarbonato', 'Bicarbonato 30g', 'Temperos e Especiarias', '30g', 350, 30),
      unitItem('temperos-espinheira-santa', 'Espinheira Santa 10g', 'Temperos e Especiarias', '10g', 350, 10),
      unitItem('temperos-alfazema', 'Alfazema 10g', 'Temperos e Especiarias', '10g', 350, 10),
      unitItem('temperos-boldo', 'Boldo 10g', 'Temperos e Especiarias', '10g', 350, 10),
      unitItem('temperos-cavalinha', 'Cavalinha 10g', 'Temperos e Especiarias', '10g', 350, 10),
      unitItem('temperos-linhaca', 'Linhaça 200g', 'Temperos e Especiarias', '200g', 1100, 200),
      unitItem('temperos-coco-ralado', 'Coco ralado 50g', 'Temperos e Especiarias', '50g', 649, 50),
      unitItem('temperos-lemon-pepper', 'Lemon pepper 20g', 'Temperos e Especiarias', '20g', 420, 20),
      unitItem('temperos-baiano', 'Tempero baiano 20g', 'Temperos e Especiarias', '20g', 420, 20),
      unitItem('temperos-colorau-100g', 'Colorau 100g', 'Temperos e Especiarias', '100g', 400, 100),
      unitItem('temperos-colorau-200g', 'Colorau 200g', 'Temperos e Especiarias', '200g', 550, 200),
      unitItem('temperos-pimenta-grao-40g', 'Pimenta em grão 40g', 'Temperos e Especiarias', '40g', 650, 40),
      unitItem('temperos-chimichurri', 'Chimichurri 20g', 'Temperos e Especiarias', '20g', 450, 20),
      unitItem('temperos-erva-doce', 'Erva-doce 25g', 'Temperos e Especiarias', '25g', 375, 25),
      unitItem('temperos-curcuma', 'Cúrcuma 110g', 'Temperos e Especiarias', '110g', 600, 110),
    ],
  },
  {
    id: 'ovos',
    title: 'Ovos',
    badge: 'Ovos',
    items: [
      unitItem('ovos-branco-30', 'Cartela de ovo branco 30 unidades', 'Ovos', 'Cartela 30 un', 1800),
      unitItem('ovos-meia-cartela-branco', 'Meia cartela de ovo branco 15 unidades', 'Ovos', 'Meia cartela 15 un', 900),
      unitItem('ovos-vermelho-30', 'Cartela de ovo vermelho 30 unidades', 'Ovos', 'Cartela 30 un', 2000),
      unitItem('ovos-meia-cartela-vermelho', 'Meia cartela de ovo vermelho 15 unidades', 'Ovos', 'Meia cartela 15 un', 1000),
    ],
  },
  {
    id: 'castanhas-outros',
    title: 'Castanhas e Outros',
    badge: 'Castanhas e Outros',
    items: [
      unitItem('castanhas-amendoim-torrado-250', 'Amendoim torrado 250g', 'Castanhas e Outros', '250g', 1100, 250),
      unitItem('castanhas-amendoim-torrado-500', 'Amendoim torrado 500g', 'Castanhas e Outros', '500g', 1700, 500),
      unitItem('castanhas-amendoim-cru-250', 'Amendoim cru 250g', 'Castanhas e Outros', '250g', 1000, 250),
      unitItem('castanhas-amendoim-cru-500', 'Amendoim cru 500g', 'Castanhas e Outros', '500g', 1500, 500),
      unitItem('castanhas-amendoim-sem-casca-500', 'Amendoim sem casca 500g', 'Castanhas e Outros', '500g', 2000, 500),
      unitItem('castanhas-caju-1kg', 'Castanha de caju 1kg', 'Castanhas e Outros', '1kg', 8000, 1000),
      unitItem('castanhas-caju-500', 'Castanha de caju 500g', 'Castanhas e Outros', '500g', 4250, 500),
      unitItem('castanhas-caju-65', 'Castanha de caju 65g', 'Castanhas e Outros', '65g', 1000, 65),
      unitItem('castanhas-caju-110', 'Castanha de caju 110g', 'Castanhas e Outros', '110g', 1500, 110),
      unitItem('castanhas-caju-210', 'Castanha de caju 210g', 'Castanhas e Outros', '210g', 2500, 210),
      unitItem('castanhas-para-1kg', 'Castanha do Pará 1kg', 'Castanhas e Outros', '1kg', 14500, 1000),
      unitItem('castanhas-para-500', 'Castanha do Pará 500g', 'Castanhas e Outros', '500g', 7500, 500),
      unitItem('castanhas-para-72', 'Castanha do Pará 72g', 'Castanhas e Outros', '72g', 1500, 72),
      unitItem('castanhas-para-144', 'Castanha do Pará 144g', 'Castanhas e Outros', '144g', 2500, 144),
      unitItem('castanhas-mel-italiana-1l', 'Mel de abelha italiana 1L', 'Castanhas e Outros', '1L', 2500),
      unitItem('castanhas-mel-500ml', 'Mel de abelha 500ml', 'Castanhas e Outros', '500ml', 1250),
      unitItem('castanhas-mel-composto', 'Mel composto', 'Castanhas e Outros', 'Unidade', 3300),
      unitItem('castanhas-molho-pimenta', 'Molho de pimenta caseiro', 'Castanhas e Outros', 'Unidade', 1300),
      unitItem('castanhas-azeite-coco-1l', 'Azeite de coco 1L', 'Castanhas e Outros', '1L', 3000),
      unitItem('castanhas-azeite-coco-500ml', 'Azeite de coco 500ml', 'Castanhas e Outros', '500ml', 1500),
      unitItem('castanhas-melaco-500ml', 'Melaço 500ml', 'Castanhas e Outros', '500ml', 2500),
      unitItem('castanhas-rapadura-amendoim', 'Rapadura com amendoim', 'Castanhas e Outros', 'Unidade', 1200),
      unitItem('castanhas-manteiga-da-terra', 'Manteiga da terra 1L', 'Castanhas e Outros', '1L', 4000),
      unitItem('castanhas-rapadura-encerada', 'Rapadura encerada', 'Castanhas e Outros', 'Unidade', 1000),
      unitItem('castanhas-doce-caju', 'Doce de caju em calda', 'Castanhas e Outros', 'Unidade', 3300),
      unitItem('castanhas-doce-jaca', 'Doce de jaca em calda', 'Castanhas e Outros', 'Unidade', 3300),
      unitItem('castanhas-doce-leite-mamao', 'Doce de leite com mamão', 'Castanhas e Outros', 'Unidade', 3300),
      unitItem('castanhas-doce-leite-caseiro', 'Doce de leite caseiro', 'Castanhas e Outros', 'Unidade', 3300),
      unitItem('castanhas-peta-200g', 'Peta vó Celeste 200g', 'Castanhas e Outros', '200g', 1520, 200),
      unitItem('castanhas-peta-100g', 'Peta vó Celeste 100g', 'Castanhas e Outros', '100g', 1125, 100),
    ],
  },
];

export const PRODUCT_BY_ID: Map<string, ProductItem> = new Map(
  PRODUCT_CATEGORIES.flatMap((cat) => cat.items.map((item) => [item.id, item]))
);
