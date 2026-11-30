import { EmptyState } from "@/components/app-ui";

/** No app instalado (Android), a grade ainda não existe: ela usa recursos do navegador. */
export function Spreadsheet() {
  return <EmptyState icon="table-large" title="A Planilha chega ao app em breve" description="Por enquanto ela funciona no navegador: abra o Dá Conta pelo site no celular ou no computador. Seus outros dados continuam aqui." />;
}
