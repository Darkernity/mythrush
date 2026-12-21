// Offline reference library and vector runner. No RPC, accounts or signing.
use std::io::{self, BufRead};
const LIMIT:u64=18_446_744_073_708_720_000;
const SUPPLY:[u8;22]=[3,2,3,2,3,2,3,3,2,3,3,2,3,2,3,3,2,3,3,2,2,3];
#[derive(Debug,PartialEq,Eq)]
pub struct Print {id:u8,tier:u8,q:u8,x:u8,tempo:i8,gift:u8,link:u8,source:u8,misses:u8,serial:u64}
fn pool(n:u64)->Option<u8>{
    let mut stop=0u64;
    for (i,count) in SUPPLY.iter().enumerate(){
        stop+=*count as u64;
        if n>0 && n<=stop {return Some(i as u8)}
    }
    None
}
impl Print {
    pub fn valid(&self)->bool{
        self.id<22 && self.tier<4 && self.q<9 && self.x<7 && (-2..=2).contains(&self.tempo)
        && self.gift<4 && self.link<4 && self.source<3 && self.misses<4 && self.serial>0
        && (self.misses!=3 || self.tier>=2 && self.q>=6)
        && (self.source!=2 || self.misses==0 && pool(self.serial)==Some(self.id))
    }
    pub fn encode(&self)->Option<[u8;12]>{
        if !self.valid(){return None}
        let mut b=[0u8;12];
        b[0]=0x20|self.misses<<2|self.source;
        b[1]=self.id|self.tier<<5;
        b[2]=self.q|self.x<<4;
        b[3]=(self.tempo+2) as u8|self.gift<<3|self.link<<5;
        b[4..].copy_from_slice(&self.serial.to_le_bytes());
        Some(b)
    }
    pub fn decode(b:&[u8])->Option<Self>{
        if b.len()!=12 || b[0]>>4!=2 || b[1]|b[2]|b[3]>=128 {return None}
        let v=Self{id:b[1]&31,tier:b[1]>>5,q:b[2]&15,x:b[2]>>4,tempo:(b[3]&7) as i8-2,
            gift:(b[3]>>3)&3,link:b[3]>>5,source:b[0]&3,misses:(b[0]>>2)&3,
            serial:u64::from_le_bytes(b[4..].try_into().ok()?)};
        v.valid().then_some(v)
    }
    pub fn delta(&self)->[i32;4]{
        let b=(2*self.tier+self.q) as i32;
        let atk=b/2+self.x as i32-5;
        let spd=self.tempo as i32;
        [4*((b+1)/2+2-self.x as i32)-5*spd,atk,spd,atk.div_euclid(2)]
    }
}
pub fn derive(seed:[u8;32],source:u8,misses:u8,serial:u64)->Option<Print>{
    let mut w=[0u64;4];
    for (k,b) in seed.chunks_exact(8).enumerate(){w[k]=u64::from_le_bytes(b.try_into().ok()?)}
    w[0]^=w[1]^w[2]^w[3];
    let mut r=(w.into_iter().find(|v| *v<LIMIT)?%11_088_000) as u32;
    let mut digit=|n:u32| {let d=(r%n) as u8;r/=n;d};
    let species=digit(22);
    let id=if source==2{pool(serial)?}else{species};
    let t=digit(100);
    let tier=if misses==3 {2+(t>=90) as u8}else{(t>=60) as u8+(t>=87) as u8+(t>=98) as u8};
    let raw=digit(9);
    let q=if misses==3 {6+raw/3}else{raw};
    let v=Print{id,tier,q,x:digit(7),tempo:digit(5) as i8-2,gift:digit(4),link:digit(4),source,misses,serial};
    v.valid().then_some(v)
}
fn unhex(s:&str)->Vec<u8>{
    s.as_bytes().chunks_exact(2).map(|b|u8::from_str_radix(std::str::from_utf8(b).unwrap(),16).unwrap()).collect()
}
fn main(){
    for line in io::stdin().lock().lines(){
        let line=line.unwrap();
        let cols:Vec<_>=line.split_ascii_whitespace().collect();
        let result=if cols.len()==1{ Print::decode(&unhex(cols[0])) }else{
            derive(unhex(cols[0]).try_into().unwrap(),cols[1].parse().unwrap(),cols[2].parse().unwrap(),cols[3].parse().unwrap())
        };
        if let Some(v)=result {
            let bytes=v.encode().unwrap();
            assert_eq!(Print::decode(&bytes).unwrap(),v);
            for x in bytes {print!("{:02x}",x)}
            for x in v.delta() {print!(" {}",x)}
            println!()
        } else {println!("reject")}
    }
}
