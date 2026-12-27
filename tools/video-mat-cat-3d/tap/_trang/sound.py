# Tiếng động riêng của tập. Có sẵn: popS, ding, buzz, knock, thud, clank, rocks, whoosh, patter, chime, noise, flt, loop, put(sfx,âm,giây,độ to,trái/phải)
popS(T0(1)+.2,.12);put(sfx,thud(90,.3,.4),T0(1)+.5,.25)
for n in range(2,len(TM['lines'])+1):put(sfx,whoosh(.4),T0(n)-.15,.05)
