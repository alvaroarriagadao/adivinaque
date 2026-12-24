import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { Player, playerTags } from '../game/logic';
import Logo from './Logo';
import { C, FONT, OUTLINE } from './theme';

interface Props {
  players: Pick<Player, 'id' | 'name' | 'color'>[];
  size: number;
  active?: number; // Asiento destacado
  passFrom?: number; // Si viene, el teléfono viaja desde este asiento hasta el activo
}

const seatAngle = (index: number, count: number) => -Math.PI / 2 + (index / count) * Math.PI * 2;

const Seat = ({ tag, color, size, x, y, active }: { tag: string; color: string; size: number; x: number; y: number; active: boolean }) => {
  const scale = useSharedValue(1);
  useEffect(() => { scale.value = withSpring(active ? 1.28 : 1, { damping: 9, stiffness: 200 }); }, [active]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={[styles.seat, { left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: size / 2, backgroundColor: color }, active && styles.seatActive, style]}>
      <Text style={[styles.initial, { fontSize: size * 0.4, lineHeight: size * 0.54, paddingTop: size * 0.08 }]} numberOfLines={1}>
        {tag}
      </Text>
    </Animated.View>
  );
};

/** La mesa vista desde arriba: cada jugador en su asiento, en el orden en que pasa el teléfono. */
const Table: React.FC<Props> = ({ players, size, active, passFrom }) => {
  const count = Math.max(players.length, 1);
  const seat = Math.min(size * 0.2, 58 - count * 1.4);
  const ring = size / 2 - seat * 0.7;
  const center = size / 2;
  const travel = useSharedValue(0);

  const moving = passFrom !== undefined && active !== undefined && passFrom !== active;
  const from = seatAngle(passFrom ?? 0, count);
  const to = active === undefined ? from : seatAngle(active, count);
  const arc = to > from ? to - from : to - from + Math.PI * 2; // Siempre hacia la izquierda del jugador

  useEffect(() => {
    if (!moving) return;
    travel.value = 0;
    travel.value = withDelay(350, withTiming(1, { duration: 800, easing: Easing.inOut(Easing.cubic) }));
  }, [passFrom, active]);

  const inner = ring - seat * 0.95;
  const phone = useAnimatedStyle(() => {
    const angle = from + arc * travel.value;
    return { transform: [{ translateX: Math.cos(angle) * inner }, { translateY: Math.sin(angle) * inner }, { rotate: `${angle + Math.PI / 2}rad` }] };
  });

  const tags = playerTags(players);
  const logo = Math.round(size * 0.62);

  return (
    <View style={{ width: size, height: size }}>
      <View style={styles.logo}><Logo size={logo} /></View>
      {players.map((player, i) => {
        const angle = seatAngle(i, count);
        return <Seat key={player.id} tag={tags[player.id]} color={player.color} size={seat} active={i === active} x={center + Math.cos(angle) * ring} y={center + Math.sin(angle) * ring} />;
      })}
      {moving && (
        <Animated.View style={[styles.phone, { left: center - 11, top: center - 17 }, phone]}>
          <View style={styles.phoneScreen} />
        </Animated.View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  logo: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  seat: { position: 'absolute', alignItems: 'center', justifyContent: 'center', borderWidth: OUTLINE, borderColor: C.ink },
  seatActive: { borderColor: C.white, zIndex: 2 },
  initial: { alignSelf: 'stretch', fontFamily: FONT.display, textTransform: 'uppercase', color: C.white, textAlign: 'center' },
  phone: { position: 'absolute', width: 22, height: 34, borderRadius: 6, backgroundColor: C.ink, padding: 3, zIndex: 3 },
  phoneScreen: { flex: 1, borderRadius: 3, backgroundColor: C.yellow },
});

export default Table;
