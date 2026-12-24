import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { C, FONT } from './theme';

const Avatar = ({ tag, color, size = 40 }: { tag: string; color: string; size?: number }) => (
  <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: color, borderWidth: size > 32 ? 3 : 2 }]}>
    <Text style={[styles.text, { fontSize: size * 0.4, lineHeight: size * 0.54, paddingTop: size * 0.08 }]} numberOfLines={1}>{tag}</Text>
  </View>
);

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center', borderColor: C.ink },
  text: { alignSelf: 'stretch', fontFamily: FONT.display, textTransform: 'uppercase', color: C.white, textAlign: 'center' },
});

export default Avatar;
