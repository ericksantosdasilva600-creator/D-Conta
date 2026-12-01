/** Raiz pública do site (ex.: "/D-Conta"). O app em si fica em "/D-Conta/app". */
export const SITE_ROOT = (process.env.EXPO_BASE_URL ?? "").replace(/\/app$/, "");
export const privacyUrl = () => `${SITE_ROOT}/privacidade.html`;
/** Endereço completo do site, usado no celular (na web o caminho relativo basta). */
export const SITE_ORIGIN = "https://ericksantosdasilva600-creator.github.io/D-Conta";
