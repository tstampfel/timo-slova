import { StyleSheet, View } from 'react-native';

import { WordScene } from '../word/WordScene';

/** The picture on the card of "Miš i sir": the scene of the word MIŠ. */
export const MouseAndCheese = () => (
  <View style={styles.picture}>
    <WordScene word="MIŠ" finished still />
  </View>
);

const styles = StyleSheet.create({ picture: { width: 290 } });
