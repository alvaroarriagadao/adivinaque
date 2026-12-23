import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { C, FONT } from './theme';

const Avatar = ({ name, color, size = 40 }: { name: string; color: string; size?: number }) => (
  <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: color, borderWidth: size > 32 ? 3 : 2 }]}>
    <Text style={[styles.text, { fontSize: size * 0.4, lineHeight: size * 0.54, paddingTop: size * 0.08 }]} numberOfLines={1}>{name.slice(0, 2)}</Text>
  </View>
);

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center', borderColor: C.ink },
  text: { fontFamily: FONT.display, textTransform: 'uppercase', color: C.white, textAlign: 'center' },
});

export default Avatar;
