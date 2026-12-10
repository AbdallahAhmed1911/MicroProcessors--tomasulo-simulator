# Lecture register aliases and immediate syntax
bne $s1, $s2, done # branch if they differ
loop: lw $t0, 36($s3)
addi $s1, $s1, -1
bne $s1, $zero, loop
done: addi $s2, $s2, 1
