import React from 'react';
import { Image, View } from 'react-native';
import { C } from './theme';

/** El logo original, recortado en círculo con contorno de tinta. */
const Logo = ({ size, border = 4 }: { size: number; border?: number }) => (
  <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: border, borderColor: C.ink, overflow: 'hidden', backgroundColor: C.bone }}>
    <Image source={require('../../assets/logo.jpg')} style={{ width: size - border * 2, height: size - border * 2 }} fadeDuration={0} />
  </View>
);

export default React.memo(Logo);
