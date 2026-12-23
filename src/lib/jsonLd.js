// 構造化データ（JSON-LD）を <script> に埋め込むときは、必ずこれを通す。
// JSON.stringify だけだと、商品名などに `</script>` が入っていたときに
// そこでタグが閉じ、続きがスクリプトとして実行されてしまう（保存型XSS）。
// `<` を \u003c に置き換えれば、JSON としての意味は変わらず、タグとしては読まれない。
export const jsonLdHtml = (data) => JSON.stringify(data).replace(/</g, '\\u003c');
