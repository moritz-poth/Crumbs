// Example recipes for a first look at the app (written for Crumbs, not copied from anywhere).
import { parseIngredient } from './core.js';

const r = (title, time, servings, tags, ingredients, steps) => ({
  title, time, servings, tags, sourceUrl: '', notes: '',
  ingredients: ingredients.map(parseIngredient), steps,
});

export const SAMPLES = () => [
  r('Rotes Curry mit Hähnchen & Spitzkohl', '35 Min', 4, ['Asiatisch', 'Hauptgericht'],
    ['600 g Hähnchenschenkel', '½ Spitzkohl', '400 ml Kokosmilch', '2 EL rote Currypaste', '1 Zwiebel', '2 EL Fischsauce', '1 Limette', '1 EL Öl'],
    ['Zwiebel in Streifen schneiden und im Öl glasig anschwitzen.', 'Currypaste kurz mitrösten, bis sie duftet.', 'Hähnchen in Stücken dazugeben und rundum anbraten.', 'Kokosmilch angießen, 15 Minuten köcheln lassen.', 'Spitzkohl in Streifen dazugeben, 5 Minuten mitgaren. Mit Fischsauce und Limette abschmecken.']),
  r('Gebratener Reis mit Ei', '15 Min', 2, ['Schnell', 'Asiatisch'],
    ['300 g gekochter Reis', '2 Eier', '1 Zwiebel', '2 Frühlingszwiebeln', '2 EL Sojasauce', '1 EL Öl'],
    ['Zwiebel würfeln und im heißen Öl anbraten.', 'Reis dazugeben und kräftig mitbraten.', 'Reis zur Seite schieben, Eier in die Pfanne schlagen und stocken lassen, dann unterheben.', 'Mit Sojasauce abschmecken und Frühlingszwiebeln darüberstreuen.']),
  r('Shakshuka mit Feta', '30 Min', 2, ['Schnell', 'Vegetarisch'],
    ['4 Eier', '2 Paprika', '400 g Tomaten aus der Dose', '100 g Feta', '1 Zwiebel', '2 Knoblauchzehen', '1 TL Kreuzkümmel', '1 EL Olivenöl'],
    ['Zwiebel, Knoblauch und Paprika klein schneiden und im Öl weich dünsten.', 'Kreuzkümmel und Tomaten dazugeben, 10 Minuten einkochen.', 'Mulden formen, Eier hineinschlagen, zugedeckt stocken lassen.', 'Feta darüberbröseln.']),
  r('Linsen-Dal', '40 Min', 4, ['Vegetarisch', 'Hauptgericht'],
    ['250 g rote Linsen', '400 ml Kokosmilch', '1 Zwiebel', '2 Knoblauchzehen', '1 Stück Ingwer', '2 TL Garam Masala', '1 Dose Tomaten', '1 Limette'],
    ['Zwiebel, Knoblauch und Ingwer fein hacken und anschwitzen.', 'Garam Masala kurz mitrösten.', 'Linsen, Tomaten, Kokosmilch und 400 ml Wasser dazugeben.', '20 Minuten köcheln, bis die Linsen zerfallen. Mit Limette abschmecken.']),
];
