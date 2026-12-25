// "Famous facts" that are disputed or plain wrong. An item that touches one is cut, not reworded.
export const CUT_LIST: { name: string; test: RegExp }[] = [
  { name: 'the wall seen from space', test: /\bwall\b.*\bfrom (?:space|orbit|the moon)\b|\bvisible from space\b/i },
  { name: 'a tenth of the brain', test: /\b(?:ten|10) ?(?:%|per ?cent)\b.*\bbrain\b|\btenth of (?:the|our|your) brain\b/i },
  { name: "a goldfish's memory", test: /\bgoldfish\b.*\b(?:memory|remember|seconds)\b/i },
  { name: "the tongue's taste zones", test: /\btongue (?:map|zones?)\b|\bpart of the tongue\b/i },
  { name: 'bulls and the colour red', test: /\bbulls?\b.*\bred\b|\bred\b.*\bbulls?\b/i },
  { name: 'the short emperor', test: /\bnapoleon\b/i },
  { name: 'horned helmets', test: /\bhorned helmets?\b|\bhorns?\b.*\bvikings?\b|\bvikings?\b.*\bhorns?\b/i },
  { name: 'lightning striking twice', test: /\blightning\b.*\btwice\b/i },
  { name: 'counting continents or oceans', test: /\bhow many (?:continents|oceans)\b/i },
  { name: 'all four hemispheres', test: /\ball four hemispheres\b/i },
  { name: 'colours in a rainbow', test: /\bhow many colou?rs\b.*\brainbow\b|\bseven colou?rs\b.*\brainbow\b/i },
  { name: 'blue blood', test: /\bblood\b.*\bblue\b|\bblue\b.*\bblood\b/i },
  { name: 'glass as a liquid', test: /\bglass\b.*\bliquid\b/i },
  { name: 'is a tomato a fruit', test: /\btomato(?:es)?\b.*\b(?:fruit|vegetable)\b/i },
  { name: 'counting the senses', test: /\bhow many senses\b/i },
];
