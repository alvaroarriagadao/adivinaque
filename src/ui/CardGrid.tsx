import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Option } from '../game/logic';
import { LABEL_HEIGHT } from './OptionCard';

const GAP = 12;

interface Props {
  options: Option[];
  renderCard: (option: Option, size: number, index: number) => React.ReactNode;
}

/** Cuatro cartas en 2x2, tan grandes como quepan en el espacio disponible. */
const CardGrid: React.FC<Props> = ({ options, renderCard }) => {
  const [box, setBox] = useState({ width: 0, height: 0 });
  const label = options.some(o => o.nombre) ? LABEL_HEIGHT : 0;
  const size = Math.floor(Math.min((box.width - GAP) / 2, (box.height - GAP) / 2 - label));
  return (
    <View style={styles.box} onLayout={e => { const { width, height } = e.nativeEvent.layout; setBox({ width, height }); }}>
      {size > 0 && (
        <View style={[styles.grid, { width: size * 2 + GAP }]}>
          {options.map((option, i) => <React.Fragment key={option.uri}>{renderCard(option, size, i)}</React.Fragment>)}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  box: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
});

export default CardGrid;
