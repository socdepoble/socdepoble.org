/** Only runner events count. Console/TAP text is deliberately ignored. */
export default async function* executionReporter(events) {
  const summaries = [];
  let global = null;
  for await (const event of events) {
    if (event.type !== 'test:summary') continue;
    const { file, counts } = event.data;
    if (typeof file === 'string') summaries.push({ file, counts });
    else global = counts;
  }
  yield `${JSON.stringify({ schema: 'sdp.node-test-execution.v1', completed: true, summaries, global })}\n`;
}
